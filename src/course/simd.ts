import { question as q, type Lesson } from "./model";

const adjustSignature = `#include <cstddef>
#include <cstdint>
#include <wasm_simd128.h>

using Word = std::uint32_t;

__attribute__((target("simd128")))
void adjust(Word* data, std::size_t n, Word amount) {`;

const maskSignature = `#include <cstdint>
#include <wasm_simd128.h>

__attribute__((target("simd128")))
unsigned qualifying(const std::uint32_t* prices, std::uint32_t limit) {`;

export const simd: Lesson[] = [
  {
    id: "simd-tail",
    title: "SIMD loads & scalar tails",
    minutes: 10,
    summary:
      "Update four unsigned quantities at a time, then handle the leftover elements safely.",
    concept:
      "SIMD applies one operation across multiple lanes. A 128-bit vector holds four 32-bit words. This drill uses Clang's WebAssembly intrinsics so you can execute the vector instructions in the browser. The native experiment uses x86 SSE2 for the same work.",
    example: `#include <wasm_simd128.h>

__attribute__((target("simd128")))
void add_four(unsigned* p) {
    v128_t values = wasm_v128_load(p);
    v128_t ones = wasm_i32x4_splat(1);
    wasm_v128_store(p, wasm_i32x4_add(values, ones));
}`,
    mechanism:
      "The load reads sixteen bytes even if you only need one lane. An unaligned load still needs a valid range. Maintain i ≤ n and test n − i ≥ 4 before each vector access. After processing complete groups, finish the last zero to three elements with scalar operations. Each lane wraps independently.",
    experiment:
      "Compare adjust and adjust_sse2 in native/codegen.cpp. Build with -O3 -fopt-info-vec-optimized. On the development machine GCC also vectorized the ordinary loop. Inspect the tail code and repeat with -fno-tree-vectorize.",
    quiz: [
      q(
        "How should a four-lane kernel process 11 words without overreading?",
        [
          "Three full loads",
          "Two full loads and three scalar words",
          "One load and four scalar words",
          "Eleven full loads",
        ],
        1,
        "Two groups consume eight words. A third full load would extend beyond the range.",
      ),
      q(
        "What does a splat do?",
        [
          "Extract the first lane",
          "Sort the lanes",
          "Copy a scalar into every lane",
          "Gather unrelated addresses",
        ],
        2,
        "A single adjustment value can be broadcast before the loop.",
      ),
      q(
        "Why compare the manual kernel against optimized portable code?",
        [
          "The compiler may already vectorize it",
          "Intrinsics always disable caches",
          "Portable code cannot use SIMD",
          "Vector width sets the clock speed",
        ],
        0,
        "Inspect the generated code before attributing a timing difference to SIMD.",
      ),
    ],
    drill: {
      title: "Adjust a batch in place",
      task: "Use wasm_i32x4_add to add amount to every word modulo 2³². Process complete groups of four and finish the tail. Do not touch adjacent words. Tests verify the output and guards. Review the vector instruction choice yourself.",
      starter: `${adjustSignature}
    // Implement the vector loop and tail.
}`,
      solution: `${adjustSignature}
    const v128_t delta = wasm_i32x4_splat(static_cast<int>(amount));
    std::size_t i = 0;
    for (; n - i >= 4; i += 4) {
        const v128_t block = wasm_v128_load(data + i);
        wasm_v128_store(data + i, wasm_i32x4_add(block, delta));
    }
    for (; i < n; ++i) {
        data[i] += amount;
    }
}`,
      hint: "Broadcast amount once. Advance by four words after storing each full vector.",
      setup: `    auto verify = [](unsigned n, Word delta) {
        alignas(16) Word a[20];
        for (unsigned i = 0; i < 20; ++i) a[i] = UINT32_MAX - i;
        adjust(a + 1, n, delta);
        for (unsigned i = 0; i < 20; ++i) {
            Word expected = UINT32_MAX - i;
            if (i >= 1 && i <= n) expected += delta;
            if (a[i] != expected) return false;
        }
        return true;
    };`,
      checks: [
        ["Empty range", "verify(0, 7)"],
        ["Short ranges", "verify(1, 2) && verify(3, 8)"],
        ["Unaligned full vectors", "verify(4, 9) && verify(12, 5)"],
        [
          "Tail and guard words",
          "verify(9, 13) && verify(10, 5) && verify(15, 9)",
        ],
        ["Unsigned wraparound", "verify(17, UINT32_MAX)"],
      ],
    },
  },
  {
    id: "simd-mask",
    title: "Comparison masks & lane selection",
    minutes: 9,
    summary:
      "Convert four parallel comparisons into a compact bitmap of qualifying prices.",
    concept:
      "A vector comparison produces one all-ones or all-zero result per lane. A bitmask operation gathers the top bit of each lane into an integer. Bit zero represents the lowest-addressed lane. You can now count matches, find the first one or skip a block with no candidates.",
    example: `// Four unsigned prices: 11, 8, 10, 13
v128_t p = wasm_v128_load(prices);
v128_t limit = wasm_i32x4_splat(10);
v128_t matches = wasm_u32x4_lt(p, limit);
unsigned mask = wasm_i32x4_bitmask(matches);
// Strictly below 10: only lane 1, so mask == 2.`,
    mechanism:
      "Use the unsigned comparison for unsigned prices. A lane with its high bit set would be negative under a signed comparison. To enumerate the matching lanes in ascending order, find the lowest set bit with std::countr_zero(mask) inside a nonzero loop, then clear it with mask &= mask - 1.",
    experiment:
      "Predict the masks for thresholds 0, 10 and UINT32_MAX before running the tests. Then write a scalar version and see whether a native compiler recognizes the same operation.",
    quiz: [
      q(
        "Which mask denotes matching lanes 0 and 3?",
        ["0b0110", "0b0011", "0b1100", "0b1001"],
        3,
        "The low four bits correspond to lanes zero through three.",
      ),
      q(
        "What bit pattern represents true in a comparison lane?",
        ["Only bit zero", "All ones", "Only the sign bit", "All zeros"],
        1,
        "A true comparison sets every bit in the lane. The bitmask instruction extracts the high bit.",
      ),
      q(
        "Why could a signed comparison accept UINT32_MAX under a small positive limit?",
        [
          "Its bits represent −1 as a signed 32-bit value",
          "The input is clamped",
          "Masks ignore high bits",
          "SIMD rounds all integers",
        ],
        0,
        "The bit pattern is the same. The comparison determines how to interpret it.",
      ),
    ],
    drill: {
      title: "Filter four price levels",
      task: "Given four valid unsigned prices, return a four-bit mask with bit i set exactly when prices[i] is at most limit. Use an unsigned SIMD comparison and extract the lane mask.",
      starter: `${maskSignature}
    const v128_t p = wasm_v128_load(prices);
    const v128_t bound = wasm_i32x4_splat(static_cast<int>(limit));
    return wasm_i32x4_bitmask(wasm_i32x4_lt(p, bound));
}`,
      solution: `${maskSignature}
    const v128_t p = wasm_v128_load(prices);
    const v128_t bound = wasm_i32x4_splat(static_cast<int>(limit));
    return wasm_i32x4_bitmask(wasm_u32x4_le(p, bound));
}`,
      hint: "The starter uses a signed, strict comparison. Both choices affect the result.",
      setup: `    std::uint32_t a[]{11, 8, 10, 13};
    std::uint32_t b[]{0, UINT32_MAX, 4, 0x80000000u};`,
      checks: [
        ["Equality included", "qualifying(a, 10) == 6"],
        ["No matches", "qualifying(a, 7) == 0"],
        ["Unsigned comparison", "qualifying(b, 0) == 1"],
        ["High-bit boundary", "qualifying(b, 0x80000000u) == 13"],
        ["All lanes", "qualifying(b, UINT32_MAX) == 15"],
      ],
    },
  },
];
