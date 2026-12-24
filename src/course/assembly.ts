import { question as q, type Lesson } from "./model";

const word = `#include <cstdint>

using Word = std::uint32_t;`;

export const assembly: Lesson[] = [
  {
    id: "lea",
    title: "Reading x86-64 address arithmetic",
    minutes: 8,
    summary:
      "Reverse a compiler-generated instruction and recover the unsigned C++ expression.",
    concept:
      "Start with the calling convention. In this Windows x64 example the first integer argument arrives in RCX and the low 32 bits of the return register are EAX. The listing below came from MinGW GCC 16.2 at -O3 on native/codegen.cpp. Your compiler and ABI may select different registers.",
    example: `extern "C" std::uint32_t offset(std::uint32_t slot) {
    return 5u * slot + 12u;
}

// Intel syntax
// lea eax, 12[rcx+rcx*4]
// ret`,
    mechanism:
      "LEA computes a base plus a scaled index plus a displacement. The brackets describe address arithmetic without loading from that address. Adding RCX to four times RCX produces five times the input. EAX takes the low 32 bits, matching unsigned wraparound. A MOV with a memory source would read bytes instead.",
    experiment:
      "Compile native/codegen.cpp to assembly using the README command. Change the coefficient to 9 and then 7. Which expression can use the base plus a single scaled index? Compare -O0 and -O3.",
    quiz: [
      q(
        "What value does lea eax, 12[rcx+rcx*4] put in EAX when RCX is 7?",
        ["40", "47", "35", "The contents of address 47"],
        1,
        "The arithmetic is 12 + 7 + 28. No load takes place.",
      ),
      q(
        "Which index scale can a conventional x86-64 address encode directly?",
        ["3", "5", "8", "16"],
        2,
        "The available scales are 1, 2, 4 and 8.",
      ),
      q(
        "Why can a compiler keep only the low 32 bits when returning 5u * slot + 12u as uint32_t for a uint32_t slot?",
        [
          "Unsigned arithmetic here is modulo 2³²",
          "All overflow is undefined",
          "The ABI saturates",
          "LEA signals an exception",
        ],
        0,
        "The result type is exactly 32 bits wide. This argument would need revisiting for a signed expression.",
      ),
    ],
    drill: {
      title: "Recover a register expression",
      task: "Translate lea eax, 20[rcx+rdx*8] into portable C++ for unsigned 32-bit arguments base and index in ECX and EDX. Preserve wraparound. The tests compare values, not a specific instruction sequence.",
      starter: `${word}

Word decode(Word base, Word index) {
    return base + index;
}`,
      solution: `${word}

Word decode(Word base, Word index) {
    return base + 8u * index + 20u;
}`,
      hint: "Treat the displacement as a constant. The scale applies only to the second register.",
      checks: [
        ["Displacement", "decode(0, 0) == 20"],
        ["Scaled index", "decode(3, 7) == 79"],
        ["Independent base", "decode(13, 1) == 41"],
        ["Result wraps", "decode(0xffffffffu, 0xffffffffu) == 11u"],
        ["High bits dropped", "decode(0, 0x20000000u) == 20"],
      ],
    },
  },
  {
    id: "cmov",
    title: "Flags & conditional moves",
    minutes: 9,
    summary:
      "Follow the condition flags through a clamp and implement saturating addition.",
    concept:
      "A source-level branch need not produce a jump. Here GCC 16.2 compiled a minimum of two unsigned values into a comparison and a conditional move. In Intel syntax the destination appears first. Track the default value in EAX and the condition under which it changes.",
    example: `// native/codegen.cpp, Windows x64, -O3
// cmp    ecx, edx
// mov    eax, edx
// cmovbe eax, ecx
// ret

return value < limit ? value : limit;`,
    mechanism:
      "CMP sets flags as if subtracting the limit from the value. MOV preserves them. CMOVBE replaces EAX when the comparison is unsigned below or equal. Equality is harmless because either value is identical. A conditional move avoids a misprediction but can lengthen a dependency chain. A predictable branch may win when it skips costly work.",
    experiment:
      "Inspect saturating_add in native/codegen.cpp. GCC on this machine used ADD and CMOVNC. Trace the carry flag for UINT32_MAX + 1 and 20 + 30. Then benchmark predictable and random input distributions separately.",
    quiz: [
      q(
        "ECX holds value and EDX holds limit. After CMP ECX, EDX followed by MOV EAX, EDX, what does EAX hold before CMOVBE?",
        ["Zero", "The comparison flags", "value", "limit"],
        3,
        "The MOV copies EDX, which holds limit, into EAX.",
      ),
      q(
        "Which condition identifies unsigned overflow of a 32-bit addition?",
        [
          "The zero flag alone",
          "A carry out of bit 31",
          "The sign bit alone",
          "A negative input",
        ],
        1,
        "Carry indicates unsigned overflow. The signed overflow flag has a different meaning.",
      ),
      q(
        "A minimum is implemented with CMP, MOV and CMOVBE. What can you conclude from those instructions alone?",
        [
          "CMOV is always faster",
          "Prediction never matters",
          "This selection uses no conditional jump",
          "No dependencies exist",
        ],
        2,
        "Instruction choice is visible. Latency still depends on the processor, inputs and surrounding instructions.",
      ),
    ],
    drill: {
      title: "Saturate a quantity",
      task: "Return the sum of two 32-bit unsigned quantities, clamping to UINT32_MAX on overflow. Work within 32-bit arithmetic. Verify generated code separately.",
      starter: `${word}

Word add(Word a, Word b) {
    return a + b;
}`,
      solution: `${word}

Word add(Word a, Word b) {
    const Word sum = a + b;
    return sum < a ? UINT32_MAX : sum;
}`,
      hint: "On unsigned wraparound the low word becomes smaller than the first addend.",
      checks: [
        ["Ordinary sum", "add(20, 30) == 50 && add(0, 0) == 0"],
        ["Boundary", "add(UINT32_MAX - 3, 3) == UINT32_MAX"],
        ["One past maximum", "add(UINT32_MAX, 1) == UINT32_MAX"],
        ["Large addends", "add(0x80000001u, 0x80000002u) == UINT32_MAX"],
        [
          "Adding zero preserves high bit",
          "add(0x80000000u, 0) == 0x80000000u",
        ],
      ],
    },
  },
];
