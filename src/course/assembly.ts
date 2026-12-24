import { question as q, type Lesson } from "./model";

const word = `#include <cstdint>

using Word = std::uint32_t;`;

export const assembly: Lesson[] = [
  {
    id: "lea",
    title: "Reading x86-64 address arithmetic",
    minutes: 9,
    summary:
      "Reverse a compiler-generated instruction and recover the unsigned C++ expression.",
    intro:
      "When reading assembly, start with a concrete input. Which register contains it? Which instruction produces the return value? For this example, keep a piece of paper handy and trace a slot number through one instruction.",
    sections: [
      {
        id: "trace",
        title: "Read the operands in order",
        blocks: [
          "This listing comes from MinGW GCC 16.2 at `-O3` on Windows x64. The first 32-bit integer argument arrives in `ECX`, the low half of `RCX`. The low 32 bits of the return value go in `EAX`. Other calling conventions can use different registers.",
          {
            code: `extern "C" std::uint32_t offset(std::uint32_t slot) {
    return 5u * slot + 12u;
}

// Intel syntax
// lea eax, 12[rcx+rcx*4]
// ret`,
          },
          "In Intel syntax the destination comes first. `lea` means load effective address. It calculates the number inside the address expression, including the displacement outside the brackets. A `mov` with that memory source would instead fetch bytes from the calculated address.",
          "For `RCX = 3`, take the base 3, add the scaled index `3 × 4`, then add 12. The result in `EAX` is 27. The processor never has to read memory at address 27.",
        ],
      },
      {
        id: "scales",
        title: "Split the expression into three parts",
        blocks: [
          "A conventional x86-64 address uses `base + index × scale + displacement`. The scale field encodes just four choices, 1, 2, 4 and 8. The displacement is a constant. The two registers can be the same, which is how the example multiplies by five.",
          {
            code: `// With RCX = 3 and RDX = 5
// lea eax, 16[rcx+rdx*2]
//          16 + 3 + 5*2 = 29`,
          },
          {
            predict:
              "Can one LEA with the same register as both inputs multiply it by nine?",
            explanation:
              "Yes. One copy as the base plus eight copies as the scaled index gives nine. Multiplying by seven this way would need a scale of six, which the instruction cannot encode.",
          },
        ],
      },
      {
        id: "width",
        title: "Keep the low word",
        blocks: [
          "The address expression can use 64-bit registers even when the destination is `EAX`. Writing the result there keeps only the low 32 bits. The high bits of the inputs cannot affect those low bits through addition and multiplication by a constant.",
          "On this target the unsigned 32-bit arithmetic in the C++ example wraps modulo 2³². For instance, `0xffffffffu + 12u` becomes 11. Use unsigned operands in the drill so crossing the boundary has defined behavior. Signed integer overflow in C++ has different rules.",
        ],
      },
    ],
    experiment:
      "Compile native/codegen.cpp to assembly using the README command. Change the coefficient to 9 and then 7. Which expression can use the base plus a single scaled index? Compare -O0 and -O3.",
    quiz: [
      q(
        "trace",
        "What value does lea eax, 12[rcx+rcx*4] put in EAX when RCX is 7?",
        ["40", "47", "35", "The contents of address 47"],
        1,
        "The arithmetic is 12 + 7 + 28. No load takes place.",
      ),
      q(
        "scales",
        "Which index scale can a conventional x86-64 address encode directly?",
        ["3", "5", "8", "16"],
        2,
        "The available scales are 1, 2, 4 and 8.",
      ),
      q(
        "width",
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
    minutes: 10,
    summary:
      "Follow the condition flags through a clamp and implement saturating addition.",
    intro:
      "A risk check caps an unsigned order quantity at a limit. C++ gives you a choice between two numbers. The compiler can implement that choice by jumping to different code or by conditionally replacing a register. Let’s trace the latter.",
    sections: [
      {
        id: "select",
        title: "Track the default and the replacement",
        blocks: [
          "The listing below uses Intel syntax with the destination first. `ECX` holds the value and `EDX` holds the limit. `cmp ecx, edx` sets status flags as if it had subtracted the limit from the value. It keeps both input registers unchanged.",
          {
            code: `// native/codegen.cpp, Windows x64, -O3
// cmp    ecx, edx
// mov    eax, edx
// cmovbe eax, ecx
// ret

return value < limit ? value : limit;`,
          },
          "`mov` first puts the limit in `EAX` and preserves the flags. `cmovbe` means move if below or equal, using an unsigned comparison. A borrow from the subtraction sets the carry flag. Equal operands set the zero flag. Either flag makes the move take effect.",
          {
            predict:
              "With value 12 and limit 10, which registers change after CMP?",
            explanation:
              "MOV puts 10 into EAX. Subtracting 10 from 12 needed no borrow and produced a nonzero result, so CMOVBE leaves EAX at 10. With value 8 the borrow would trigger the move of 8.",
          },
        ],
      },
      {
        id: "carry",
        title: "Detect overflow when adding quantities",
        blocks: [
          "For a 32-bit `add`, carry means a bit went past bit 31. Picture adding one to `0xffffffff`. The full result is `0x100000000`, so the low word becomes zero and the carry flag is set.",
          {
            code: `std::uint32_t a = UINT32_MAX - 2;
std::uint32_t b = 5;
std::uint32_t sum = a + b;  // 2 after wrapping`,
          },
          "In portable C++ compare the wrapped sum to `a`. Without a carry, adding an unsigned value can only keep or increase `a`. With a carry, subtracting 2³² from the mathematical sum makes the result smaller than `a`. The drill asks you to return the maximum on that path. `cmovnc` means move if there was no carry.",
        ],
      },
      {
        id: "cost",
        title: "Separate the instruction choice from its cost",
        blocks: [
          "This `cmp`, `mov`, `cmovbe` sequence selects the result without a conditional jump. An unpredictable branch can waste work when the processor guesses wrong. A conditional move avoids that particular risk.",
          "The move still depends on the flags and its input values. A predictable branch can win if it lets you skip an expensive calculation. Try both a stream of orders that almost always pass the limit check and one with a random mix before drawing a performance conclusion.",
        ],
      },
    ],
    experiment:
      "Inspect saturating_add in native/codegen.cpp. GCC on this machine used ADD and CMOVNC. Trace the carry flag for UINT32_MAX + 1 and 20 + 30. Then benchmark predictable and random input distributions separately.",
    quiz: [
      q(
        "select",
        "ECX holds value and EDX holds limit. After CMP ECX, EDX followed by MOV EAX, EDX, what does EAX hold before CMOVBE?",
        ["Zero", "The comparison flags", "value", "limit"],
        3,
        "The MOV copies EDX, which holds limit, into EAX.",
      ),
      q(
        "carry",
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
        "cost",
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
