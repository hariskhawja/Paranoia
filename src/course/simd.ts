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
    intro:
      "Imagine adding one tick to every price in a packet. The same operation applies to independent values, so you can group the work. SIMD stands for single instruction, multiple data. Let’s trace one group and then handle the tricky part at the end of the packet.",
    sections: [
      {
        id: "splat",
        title: "Turn one adjustment into four",
        blocks: [
          "Here each word is 32 bits wide. A 128-bit vector holds four words, called lanes. The browser compiler uses WebAssembly SIMD. The header declares the operations, and the target attribute enables them for this function. Assume `p` points to at least four valid words.",
          {
            code: `#include <wasm_simd128.h>

__attribute__((target("simd128")))
void add_four(unsigned* p) {
    v128_t values = wasm_v128_load(p);
    v128_t ones = wasm_i32x4_splat(1);
    wasm_v128_store(p, wasm_i32x4_add(values, ones));
}`,
          },
          "`wasm_v128_load` reads 16 bytes starting at `p`. A splat broadcasts one scalar into every lane. `wasm_i32x4_add` adds corresponding lanes and the store writes all four results back.",
          "For input `[2, 9, 0xffffffff, 7]` and a splat of 1 you get `[3, 10, 0, 8]`. Each lane keeps its low 32 bits. Carry never crosses a lane boundary. In the drill, broadcast `static_cast<int>(amount)` once before the loop. On the WebAssembly target that preserves the 32-bit pattern.",
        ],
      },
      {
        id: "tail",
        title: "Stop while a whole group still fits",
        blocks: [
          "A legal unaligned load can start at a word that is off the 16-byte boundary. It still reads all 16 bytes. Even if you only use the first lane, all four words must be available.",
          {
            code: `// n = 10 words, i = first unprocessed word
// i = 0    10 left    vector covers 0..3
// i = 4     6 left    vector covers 4..7
// i = 8     2 left    scalar updates at 8 and 9`,
          },
          "Maintain `i <= n` and check `n - i >= 4` before loading from `data + i`. Advance by four words after the store. The subtraction stays valid because the loop never advances past `n`. A second loop handles one word at a time until `i == n`.",
          {
            predict: "What if the caller supplies only three words?",
            explanation:
              "The vector loop runs zero times. The scalar loop handles all three. Padding the operation with a fourth store could change someone else’s data.",
          },
        ],
      },
      {
        id: "baseline",
        title: "Check what your compiler already does",
        blocks: [
          "First write a simple loop that expresses the same unsigned arithmetic.",
          {
            code: `for (std::size_t i = 0; i < n; ++i) {
    data[i] += amount;
}`,
          },
          "At high optimization levels a compiler may recognize independent iterations and generate SIMD plus a tail automatically. Compare the optimized versions on the same target, checking both results and assembly. Browser tests catch wrong values and overwritten guard words. They cannot tell you whether the manual version saves time.",
        ],
      },
    ],
    experiment:
      "Compare adjust and adjust_sse2 in native/codegen.cpp. Build with -O3 -fopt-info-vec-optimized. On the development machine GCC also vectorized the ordinary loop. Inspect the tail code and repeat with -fno-tree-vectorize.",
    quiz: [
      q(
        "tail",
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
        "splat",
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
        "baseline",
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
    intro:
      "A feed handler has four unsigned prices and a limit. A downstream function needs to know which prices qualify. You can pass that information in the lowest four bits of one integer. To build it, separate the comparison from the packing step.",
    sections: [
      {
        id: "truth",
        title: "Inspect a comparison before packing it",
        blocks: [
          "Start with a strict rule, price below 10. The load takes four words in memory order. The splat produces four copies of the limit. `wasm_u32x4_lt` compares unsigned values lane by lane.",
          {
            code: `// Four unsigned prices: 11, 8, 10, 13
v128_t p = wasm_v128_load(prices);
v128_t limit = wasm_i32x4_splat(10);
v128_t matches = wasm_u32x4_lt(p, limit);
unsigned mask = wasm_i32x4_bitmask(matches);
// Strictly below 10: only lane 1, so mask == 2.`,
          },
          "The comparison itself returns another 128-bit vector. Each true lane contains 32 one bits, or `0xffffffff`. Each false lane contains 32 zero bits. Before the last instruction, `matches` is `[0, 0xffffffff, 0, 0]`. That full-width representation also lets you select data with bitwise operations.",
        ],
      },
      {
        id: "order",
        title: "Read lane numbers from the right",
        blocks: [
          "`wasm_i32x4_bitmask` takes the top bit of each lane. Lane 0, at the lowest address, supplies bit 0. In a written binary number that is the rightmost digit. The four lane weights in memory order are 1, 2, 4 and 8.",
          {
            code: `// Lane index       0   1   2   3
// Price           11   8  10  13
// Price < 10       F   T   F   F    0b0010
// Price <= 10      F   T   T   F    0b0110`,
          },
          {
            predict: "If only lanes 0 and 2 match, what number do you return?",
            explanation:
              "Their weights add to 1 + 4 = 5. Written with four digits, this is 0b0101.",
          },
          "To visit just the matches, use `std::countr_zero(mask)` from `<bit>` to locate the lowest set bit while the mask is nonzero. Then `mask &= mask - 1` clears that bit.",
        ],
      },
      {
        id: "signed",
        title: "Choose the comparison to match the data",
        blocks: [
          "`0xffffffff` represents 4,294,967,295 as an unsigned price and −1 as a signed 32-bit integer. A signed comparison against 10 would accept this huge price. The vector carries raw bits, so the operation you choose determines their meaning.",
          "Read the starter’s `wasm_i32x4_lt` in parts. The `i32` comparison treats lanes as signed, and `lt` excludes equality. For unsigned prices use `u32`, and for an inclusive limit choose the `le` suffix. The extraction step stays the same.",
        ],
      },
    ],
    experiment:
      "Predict the masks for thresholds 0, 10 and UINT32_MAX before running the tests. Then write a scalar version and see whether a native compiler recognizes the same operation.",
    quiz: [
      q(
        "order",
        "Which mask denotes matching lanes 0 and 3?",
        ["0b0110", "0b0011", "0b1100", "0b1001"],
        3,
        "The low four bits correspond to lanes zero through three.",
      ),
      q(
        "truth",
        "What bit pattern represents true in a comparison lane?",
        ["Only bit zero", "All ones", "Only the sign bit", "All zeros"],
        1,
        "A true comparison sets every bit in the lane. The bitmask instruction extracts the high bit.",
      ),
      q(
        "signed",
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
