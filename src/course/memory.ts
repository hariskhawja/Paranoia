import { question as q, type Lesson } from "./model";

export const memory: Lesson[] = [
  {
    id: "layout",
    title: "Struct padding & alignment",
    minutes: 9,
    summary:
      "See how the compiler lays out data in memory and reduce wasted space by reordering struct members.",
    intro:
      "A quote has a one-byte side, a four-byte price and a one-byte venue. That adds up to six bytes. Why does an array of a million quotes take up twelve million bytes on this machine? Work out where the first two records start and you can account for every byte.",
    sections: [
      {
        id: "offsets",
        title: "Find the first legal address",
        blocks: [
          "An offset counts bytes from the start of an object. Offset 0 is the first byte. Alignment is a restriction on where an object may start. If a price needs four-byte alignment, its address must be divisible by four.",
          {
            code: `#include <cstdint>

struct Quote {
    char side;
    std::uint32_t price;
    char venue;
};`,
          },
          "Assume this target uses eight-bit bytes, aligns `std::uint32_t` to four bytes and places each member at the first legal offset. Start a `Quote` at address 1000. The side takes address 1000. The next available address is 1001.",
          {
            predict: "Could the price start at address 1002?",
            explanation:
              "No. The first multiple of four available is 1004. That leaves addresses 1001, 1002 and 1003 unused. These three bytes are internal padding.",
          },
          "The compiler leaves a three-byte gap after the side so the price can start at 1004. That gap is called internal padding. The price occupies addresses 1004 through 1007, which are offsets 4 through 7. The venue goes at offset 8. Nine bytes now cover all three fields. We still have to place the next quote.",
        ],
      },
      {
        id: "stride",
        title: "Why the last three bytes exist",
        blocks: [
          "In Python, a list of objects usually stores references. A C++ array `Quote quotes[2]` stores the two records themselves, back to back. The distance from one element to the next is the stride. It equals `sizeof(Quote)`.",
          "A stride of nine would start the second record at 1009. Its price would start at 1013, which violates the alignment rule. Rounding the stride up to twelve puts the next record at 1012 and its price at 1016. The first record’s bytes at offsets 9–11 are tail padding.",
          {
            code: `// Starting addresses when the array begins at 1000
//             side    price       venue
// quotes[0]   1000    1004–1007   1008
// quotes[1]   1012    1016–1019   1020`,
          },
          "Tail padding belongs to the type. A standalone `Quote` also occupies twelve bytes on this target.",
        ],
      },
      {
        id: "queries",
        title: "Ask the compiler three different questions",
        blocks: [
          "Use `sizeof` to measure the whole object, `alignof` to ask which alignment the type requires, and `offsetof` from `<cstddef>` to locate a particular member in a standard-layout type like this one. These results describe the target you compile for.",
          {
            code: `#include <cstddef>
#include <cstdio>

// Add this after the Quote declaration.
int main() {
    std::printf("size = %zu\\n", sizeof(Quote));
    std::printf("alignment = %zu\\n", alignof(Quote));
    std::printf("price = %zu\\n", offsetof(Quote, price));
    std::printf("venue = %zu\\n", offsetof(Quote, venue));
}`,
          },
          "Here `%zu` prints a `std::size_t`, the unsigned integer type these measurements use. Expect 12, 4, 4 and 8. The two fours have different meanings. The first is a rule about addresses. The second tells you where `price` happens to sit in this declaration.",
          "The similar spelling `alignas` requests alignment on a declaration. For example, `alignas(16) Quote q{};` asks for a suitably aligned address for `q`. The type `Quote` keeps its original alignment.",
        ],
      },
      {
        id: "reorder",
        title: "Fit more quotes into a cache line",
        blocks: [
          "Before toggling the diagram, predict the offsets if you move the price to the front. The compiler keeps the declaration order for these ordinary public members. It won’t group the two chars for you.",
          { diagram: "layout" },
          "With the price first, the fields fill offsets 0–5. Two bytes of tail padding take the stride to eight.",
          "A CPU cache holds adjacent bytes in blocks called cache lines. Suppose a line holds 64 bytes and the array starts at the beginning of a line. With a stride of 12, the first five quotes use 60 bytes. Only four bytes of the sixth quote fit before the next line begins. With a stride of eight, exactly eight whole quotes fit.",
          "A million records now need four million fewer bytes. Whether a scan gets faster depends on what it reads and how the processor fetches it. Reordering also changes positional initialization and binary offsets. If another process reads the old layout, coordinate that change first.",
        ],
      },
    ],
    experiment:
      "Compile the program twice. For the second run, put the two chars first and the price last. Predict all four outputs before running it. Then compare that ordering with the price-first version in the diagram. Can two layouts have the same stride but different price offsets?",
    quiz: [
      q(
        "offsets",
        "A struct starts at address 1000. Its first field occupies one byte. What is the earliest offset for the next field if it needs four-byte alignment?",
        ["Byte 1", "Byte 4", "Byte 8", "Byte 3"],
        1,
        "Offset 4 is the first multiple of four after the one-byte side.",
      ),
      q(
        "stride",
        "Why can a struct have padding after its last member?",
        [
          "To keep successive array elements aligned",
          "To store a type tag",
          "To make every object 64 bytes",
          "To terminate a string",
        ],
        0,
        "The stride is sizeof(T). Rounding nine bytes up to twelve keeps each Quote aligned, including the second one.",
      ),
      q(
        "queries",
        "Which expression reports the required alignment of Quote?",
        [
          "sizeof(Quote)",
          "offsetof(Quote, venue)",
          "alignof(Quote)",
          "alignas(Quote)",
        ],
        2,
        "alignof(Quote) asks for the address requirement. sizeof counts all bytes, offsetof locates one field, and alignas requests alignment.",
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
    minutes: 10,
    summary:
      "Parse a message without copying its payload or leaving a dangling reference.",
    intro:
      "A packet contains `AAPL|192`. You want to compare the symbol with `AAPL` and discard the rest. You can do that without copying four characters. The price of avoiding the copy is that you must keep track of who owns the bytes and where the symbol ends.",
    sections: [
      {
        id: "borrow",
        title: "Follow the owner and the view",
        blocks: [
          "A Python string slice gives you a value you can keep after the original variable goes away. In C++, choose whether your slice should own its characters. A `std::string` owns storage. A `std::string_view` describes a range in someone else’s storage.",
          {
            code: `#include <string>
#include <string_view>

std::string line = "AAPL|192";
std::string_view packet{line};
auto ticker = packet.substr(0, 4);
auto copy = ticker;`,
          },
          "Think of a view as a start address and a length. `packet.data()` gives you the address of the first character. `packet.size()` is 8. The shorter view `ticker` has the same starting address and a length of 4. Copying it into `copy` duplicates that description. All three views still depend on `line`.",
          {
            predict: "If you assign line[0] = 'M', what does copy show?",
            explanation:
              "MAPL. Writing a character through operator[] leaves the buffer in place. Both views read the updated bytes. A separate owning string constructed from ticker before the edit would still contain AAPL.",
          },
        ],
      },
      {
        id: "slice",
        title: "Find the boundary in a real packet",
        blocks: [
          "Tickers have different lengths. `find('|')` gives the zero-based position of the first separator. `substr(start, count)` takes a character count as its second argument. Here the start is zero, so the position of the separator also equals the number of characters to keep.",
          {
            code: `std::string_view message = "MSFT|410|25";
auto split = message.find('|');        // 4
auto field = message.substr(0, split); // MSFT
auto rest = message.substr(split + 1); // 410|25`,
          },
          "If the separator is first, the count is zero and the first field is empty. If it is missing, `find` returns `std::string_view::npos`, a special large unsigned value. `substr(0, npos)` clamps the count to the available characters. That gives you the entire input.",
          "The last line above assumes a separator exists. Check `split != std::string_view::npos` before computing the start of the second field. Otherwise adding one to that unsigned sentinel wraps to zero.",
        ],
      },
      {
        id: "lifetime",
        title: "Spot the dangling view",
        blocks: [
          "These two expressions differ by the type on the left of the dot. Predict which result survives its semicolon.",
          {
            code: `std::string line = "AAPL|192";
std::string_view input{line};

std::string_view a = input.substr(0, 4);
std::string_view b = line.substr(0, 4);
// Do not read b here.`,
          },
          "The first call returns a view into `line`. The second produces a new temporary `std::string`. The view `b` borrows from that temporary, which is destroyed at the semicolon. The original `line` is still alive, but it never owned the bytes that `b` referred to.",
          "A second way to lose the buffer is reallocation. If appending more data makes `line` move its characters elsewhere, `a` still holds the old address. Rebuild the view after modifying the buffer. If a field must survive the next packet, make an owning copy with `std::string saved{a};` while the view is valid.",
        ],
      },
      {
        id: "terminator",
        title: "Where does a C string stop?",
        blocks: [
          "A C string ends at the first byte whose value is zero, written `\\0`. That byte is different from the printable digit `0`. A view already has a length, so it can end before a zero byte or even contain one.",
          "In the first example `ticker.data()` points at the A in the original packet. Making a view did not insert a zero after the L. A function that only sees this pointer can continue through the separator into the price.",
          {
            code: `#include <cstring>
#include <cstdio>

std::string_view packet = "AAPL|192";
auto ticker = packet.substr(0, 4);

auto n = std::strlen(ticker.data()); // 8
std::printf("%s", ticker.data());    // AAPL|192`,
          },
          "This demonstration is safe because the original literal has a terminator at the end of the packet. `std::strlen` counts up to the first zero. `std::printf` with `%s` prints up to that zero. `std::puts` does the same and adds a newline. None receives the view’s length. With a raw buffer that has no accessible terminator, scanning for one can read outside the buffer and cause undefined behavior.",
        ],
      },
      {
        id: "counted",
        title: "Write exactly the bytes in a view",
        blocks: [
          "Consider a binary field containing A, a zero byte and B. The two-argument view constructor below takes a pointer and an explicit length. Without the length, construction from the pointer would stop at the first zero.",
          {
            code: `const char raw[] = {'A', '\\0', 'B', 'X', '\\0'};
std::string_view v{raw, 3};`,
          },
          { diagram: "bytes" },
          "Use `std::fwrite` from `<cstdio>` when you have a C file stream and a known byte count. A stream is an open destination for output. Here `file` is a pointer to a `std::FILE` that was opened for writing in binary mode, so the bytes go through unchanged.",
          "Read the four arguments from left to right. Where do the bytes start? How large is each item? How many items should be written? Which stream receives them?",
          {
            code: `// file is an open, writable binary std::FILE*.
const auto written = std::fwrite(
    v.data(),  // address of A
    1,         // one byte per item
    v.size(),  // three items
    file       // destination
);`,
          },
          "The call requests three one-byte items. On success the stream gets `41 00 42` in hexadecimal on an ASCII system. The zero is data. The X is outside the range. `fwrite` returns the number of complete items written, so check `written == v.size()` here and handle a short write.",
          {
            predict: "What changes if you swap 1 and v.size()?",
            explanation:
              "The same three bytes are requested, this time as one three-byte item. A successful call returns 1 instead of 3. This is why the order of the two numbers matters.",
          },
          "The same idea works with C++ streams. For this small field `std::cout.write(v.data(), v.size())` also takes an explicit count. In either API, the range must still be valid when the write happens.",
        ],
      },
    ],
    experiment:
      "Change the view in the byte example to `std::string_view v{raw + 1, 2};`. Predict `v.size()`, `std::strlen(v.data())` and the two bytes a successful counted write sends. Compare your predictions with the byte diagram, starting at offset 1.",
    quiz: [
      q(
        "borrow",
        "Two string_view objects are copies of one another. What did the copy operation duplicate?",
        [
          "All characters",
          "Ownership of the string",
          "A description of the range",
          "A reference count",
        ],
        2,
        "Both views describe the same range. They share a start address and length without owning the bytes.",
      ),
      q(
        "lifetime",
        "A view points into a string that reallocates. What can you assume?",
        [
          "The view follows it",
          "The view must be treated as invalid",
          "The view becomes empty",
          "The string is pinned",
        ],
        1,
        "The view still contains its old address and length. Reallocation can release that storage. Construct a new view from the updated owner.",
      ),
      q(
        "counted",
        "A view v contains four bytes in order — X, Y, a zero byte and Z. Which call writes all four to the open binary stream file, assuming success?",
        [
          "std::strlen(v.data())",
          "std::puts(v.data())",
          'std::printf("%s", v.data())',
          "std::fwrite(v.data(), 1, v.size(), file)",
        ],
        3,
        "v.size() is 4, so fwrite requests four one-byte items. strlen reports 2, %s prints only XY, and puts prints XY followed by a newline. The embedded zero ends each C string scan.",
      ),
    ],
    drill: {
      title: "Extract a symbol without a copy",
      task: "Return a view into the input before its first pipe character. With no pipe, return the whole range. Handle empty fields and preserve embedded zero bytes.",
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
        [
          "Embedded zero stays in the field",
          'symbol(std::string_view("A\\0B|4", 5)) == std::string_view("A\\0B", 3)',
        ],
        ["Empty inputs", 'symbol("|4").empty() && symbol("").empty()'],
      ],
    },
  },
];
