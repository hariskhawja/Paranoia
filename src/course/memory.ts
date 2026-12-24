import { question as q, type Lesson } from "./model";

export const memory: Lesson[] = [
  {
    id: "layout",
    title: "Struct padding & alignment",
    minutes: 6,
    summary:
      "See how the compiler lays out data in memory and reduce wasted space by reordering struct members.",
    concept:
      "A Python list typically holds references. A C++ array of records places the records themselves next to one another. Each element starts exactly sizeof(Record) bytes after the last, including any padding. That stride matters when you scan millions of entries.",
    example: `#include <cstdint>

struct Quote {
    char side;            // offset 0
    std::uint32_t price;  // offset 4
    char venue;           // offset 8
};`,
    mechanism:
      "Assume a four-byte size and alignment for the price. The compiler skips bytes 1–3 before it, then adds three trailing bytes so the next array element stays aligned. This layout uses 12 bytes for six bytes of data. Put price first and the stride falls to eight on this ABI. A smaller working set can reduce cache misses. It also changes member offsets and positional initialization.",
    experiment:
      "Print sizeof, alignof and offsetof for both versions on your machine. Predict how many complete records fit in an aligned 64-byte line. Never reorder a published binary interface without coordinating both sides.",
    quiz: [
      q(
        "A struct starts with a one-byte side followed by a price requiring 4-byte alignment. At which byte offset can price first begin?",
        ["Byte 1", "Byte 4", "Byte 8", "Byte 3"],
        1,
        "Offset 4 is the first multiple of four after the one-byte side.",
      ),
      q(
        "Why can a struct have padding after its last member?",
        [
          "To keep successive array elements aligned",
          "To store a type tag",
          "To make every object 64 bytes",
          "To terminate a string",
        ],
        0,
        "An array advances by sizeof(T). Every element has to satisfy alignof(T).",
      ),
      q(
        "Which expression reports the required alignment of Quote?",
        [
          "sizeof(Quote)",
          "offsetof(Quote, venue)",
          "alignof(Quote)",
          "alignas(Quote)",
        ],
        2,
        "alignof queries the alignment. alignas requests an alignment on a declaration.",
      ),
    ],
    drill: {
      title: "Shrink a market tick",
      task: "Reorder the three fields of Tick to fit in eight bytes on this target. Keep their types, names and natural alignment. Avoid packing directives.",
      starter: `#include <cstdint>

struct Tick {
    char side;
    std::uint32_t price;
    char venue;
};`,
      solution: `#include <cstdint>

struct Tick {
    std::uint32_t price;
    char side;
    char venue;
};`,
      hint: "Group the two single-byte fields together. Consider where the next four-byte boundary falls.",
      setup: `    Tick t{};
    t.side = 'B';
    t.price = 100000;
    t.venue = 'X';`,
      checks: [
        ["Tick occupies 8 bytes", "sizeof(Tick) == 8"],
        [
          "Natural alignment preserved",
          "alignof(Tick) == alignof(std::uint32_t)",
        ],
        [
          "Fields are independent",
          "t.side == 'B' && t.price == 100000 && t.venue == 'X'",
        ],
        [
          "Original field types",
          "__is_same(decltype(t.price), std::uint32_t) && __is_same(decltype(t.side), char) && __is_same(decltype(t.venue), char)",
        ],
      ],
    },
  },
  {
    id: "views",
    title: "Lifetimes & borrowed views",
    minutes: 7,
    summary:
      "Parse a message without copying its payload or leaving a dangling reference.",
    concept:
      "A Python string slice usually owns its characters. std::string_view is a non-owning range, typically a pointer and a length. Copying the view copies this description. The original bytes must still exist whenever you access them.",
    example: `std::string line = "AAPL|192";
std::string_view packet{line};
auto symbol = packet.substr(0, packet.find('|'));
// symbol refers to the first four bytes of line`,
    mechanism:
      "string_view::substr returns another view. string::substr on an lvalue produces a string, so assigning that temporary to a view leaves a dangling pointer at the semicolon. Even a live source can invalidate a view by reallocating. Pass length-aware ranges to consumers because a slice may have no trailing zero.",
    experiment:
      "Replace packet.substr with line.substr and reason about destruction of the temporary. Try a native build with lifetime warnings enabled. Never use a successful read as proof that a view is valid.",
    quiz: [
      q(
        "What does copying a string_view copy?",
        [
          "All characters",
          "Ownership of the string",
          "A description of the range",
          "A reference count",
        ],
        2,
        "Neither view extends the lifetime of the bytes.",
      ),
      q(
        "A view points into a string that reallocates. What can you assume?",
        [
          "The view follows it",
          "The view must be treated as invalid",
          "The view becomes empty",
          "The string is pinned",
        ],
        1,
        "The old buffer can be released. Rebuild the view from its owner.",
      ),
      q(
        "Which call respects an embedded zero in a view v?",
        [
          "std::strlen(v.data())",
          "std::puts(v.data())",
          'std::printf("%s", v.data())',
          "std::fwrite(v.data(), 1, v.size(), file)",
        ],
        3,
        "The explicit byte count preserves embedded zeros and prevents reading past the view.",
      ),
    ],
    drill: {
      title: "Extract a symbol without a copy",
      task: "Return a view into the input before its first pipe character. With no pipe, return the whole range. Handle empty fields.",
      starter: `#include <string_view>

std::string_view symbol(std::string_view line) {
    return {};
}`,
      solution: `#include <string_view>

std::string_view symbol(std::string_view line) {
    return line.substr(0, line.find('|'));
}`,
      hint: "When find returns npos, substr clamps the requested count to the remaining length.",
      setup: '    const char input[] = "AB|4|8";',
      checks: [
        ["First field", 'symbol(input) == "AB"'],
        ["Borrows the input", "symbol(input).data() == input"],
        ["No separator", 'symbol("ABC") == "ABC"'],
        ["Empty inputs", 'symbol("|4").empty() && symbol("").empty()'],
      ],
    },
  },
];
