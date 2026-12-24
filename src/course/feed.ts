import { question as q, type Lesson } from "./model";

const parser = `#include <charconv>
#include <cstdint>
#include <string_view>

bool parse_ticks(std::string_view text, std::uint32_t& out) {`;

const orderBook = `#include <bit>
#include <cstdint>

struct Bids {
    unsigned quantity[64]{};
    std::uint64_t occupied = 0;

    void set(unsigned level, unsigned size) {`;

export const feed: Lesson[] = [
  {
    id: "parse",
    title: "Bounded integer parsing",
    minutes: 9,
    summary:
      "Decode a price field directly from a packet and reject malformed input without exceptions.",
    intro:
      "A packet says `MSFT|125X|50`. The price field is supposed to contain a whole number of ticks. If your parser accepts the first three digits, the trading system gets a plausible price from a malformed message. Let’s make that failure visible.",
    sections: [
      {
        id: "range",
        title: "Ask two questions about the result",
        blocks: [
          "`std::from_chars` from `<charconv>` reads between two pointers. The first points at the first byte to consider and the second points one past the last. The parser stops at that boundary even if more digits follow in the underlying packet. No terminating zero is required.",
          {
            code: `std::string_view field = "125X";
unsigned value = 0;
auto end = field.data() + field.size();
auto result = std::from_chars(field.data(), end, value);
// result.ec == std::errc{}
// value == 125, but result.ptr points to 'X'`,
          },
          "Read `result.ec` first. The value `std::errc{}` means conversion succeeded. Next inspect `result.ptr`, the first byte the parser did not consume. In the example it points three bytes into a four-byte range, so this price must be rejected.",
          "There’s a second trap. `4294967296` is one larger than the maximum `std::uint32_t`. The parser can reach the end of those digits and still report `std::errc::result_out_of_range`. Both checks matter.",
        ],
      },
      {
        id: "syntax",
        title: "Decide which spellings the feed allows",
        blocks: [
          "Base 10 is the integer overload’s default. Leading zeros are decimal digits, so `0007` gives seven. The parser skips no leading whitespace and accepts no leading plus sign. An unsigned destination also rules out a minus sign.",
          "If no characters match, `ec` is `std::errc::invalid_argument` and `ptr` equals the start. If the field starts with digits followed by a space or decimal point, the prefix can succeed. A strict field parser rejects either case.",
          {
            predict:
              "What happens if the buffer holds 1259 but the view covers the first three characters?",
            explanation:
              "The end pointer sits just before 9. The parser consumes the entire supplied range, so 125 is valid for that view.",
          },
        ],
      },
      {
        id: "commit",
        title: "Protect the last good price",
        blocks: [
          "Suppose the output variable holds 91 from the last valid packet. Passing it directly into `from_chars` for `125X` overwrites it with 125 before you even get to check the suffix. Returning false afterward leaves the caller with bad data.",
          {
            code: `std::uint32_t candidate{};
auto result = std::from_chars(first, last, candidate);

if (result.ec == std::errc{} && result.ptr == last) {
    price = candidate;
}`,
          },
          "Keep the temporary on the stack. Reject an empty field up front and assign to the caller’s output only after both checks succeed. This requires no allocation and preserves the last known price on every rejection.",
        ],
      },
    ],
    experiment:
      "Generate alternating valid and malformed fields. Compare this approach with constructing a temporary string and parsing it. Check equal acceptance rules and outputs before timing. Separate valid data from an error-heavy workload.",
    quiz: [
      q(
        "range",
        "When has std::from_chars successfully parsed an entire nonempty decimal field?",
        [
          "Only a nonzero result",
          "No error and ptr equals end",
          "Only ptr equals end",
          "At least one digit was consumed",
        ],
        1,
        "Overflow can consume all digits, and a successful prefix conversion can leave trailing characters.",
      ),
      q(
        "syntax",
        "Which input succeeds as a complete base-10 unsigned integer?",
        ["+15", " 15", "15.0", "0015"],
        3,
        "Leading zeros are ordinary decimal digits here. Whitespace and a leading plus are not consumed.",
      ),
      q(
        "commit",
        "Why parse a price with std::from_chars into a temporary before checking that it consumed the entire field?",
        [
          "To permit partial input",
          "To force a heap allocation",
          "To preserve out when a suffix invalidates the field",
          "To silence overflow",
        ],
        2,
        "A numeric prefix can update the parse destination before the trailing bytes are rejected.",
      ),
    ],
    drill: {
      title: "Validate a price field",
      task: "Parse a nonempty decimal uint32_t using std::from_chars. Leading zeros and zero are valid. Reject overflow, signs, whitespace and trailing bytes. On failure, leave out unchanged. Avoid copying or allocating.",
      starter: `${parser}
    if (text.empty()) return false;
    auto end = text.data() + text.size();
    auto result = std::from_chars(text.data(), end, out);
    return result.ec == std::errc{};
}`,
      solution: `${parser}
    if (text.empty()) return false;

    std::uint32_t value;
    auto end = text.data() + text.size();
    auto result = std::from_chars(text.data(), end, value);
    if (result.ec != std::errc{} || result.ptr != end) {
        return false;
    }

    out = value;
    return true;
}`,
      hint: "The returned pointer answers a different question from the error code. Inspect both before writing out.",
      setup: `    std::uint32_t price = 0;
    auto rejected = [&](std::string_view field) {
        price = 91;
        return !parse_ticks(field, price) && price == 91;
    };`,
      checks: [
        [
          "Leading zeros and zero",
          'parse_ticks("00023", price) && price == 23 && parse_ticks("0", price) && price == 0',
        ],
        [
          "Unsigned maximum",
          'parse_ticks("4294967295", price) && price == UINT32_MAX',
        ],
        ["Reject overflow", 'rejected("4294967296")'],
        [
          "Reject prefix-only conversion",
          'rejected("125X") && rejected("9 ") && rejected("8.2")',
        ],
        [
          "Reject signs, whitespace and empty input",
          'rejected("+1") && rejected("-1") && rejected(" 1") && rejected({})',
        ],
        [
          "Respect the supplied range",
          'parse_ticks(std::string_view("123X", 3), price) && price == 123',
        ],
      ],
    },
  },
  {
    id: "best-bid",
    title: "Best bid with a bitmap",
    minutes: 12,
    summary:
      "Maintain the highest populated price in a bounded book as updates and cancellations arrive.",
    intro:
      "A bid is an offer to buy. The best bid is the highest price that still has a buyer. Suppose an order book covers 64 consecutive prices, with level 0 the cheapest. When the highest bid disappears, how can we find its successor without scanning every empty level?",
    sections: [
      {
        id: "mask",
        title: "Build a one-bit mask for a level",
        blocks: [
          "Keep the actual quantities in an array. In a separate unsigned 64-bit integer, use bit `i` to record whether `quantity[i]` is nonzero. Bit 0 is the least significant bit. Moving a single 1 left by three places gives `0b1000`, the mask for level 3.",
          {
            code: `unsigned level = 40;
auto bit = std::uint64_t{1} << level;`,
          },
          "On our target `1u` has 32 bits. Shifting that by 40 has undefined behavior, even if you later convert the result to 64 bits. Start with a 64-bit operand and reject `level >= 64` before either shifting or indexing the array.",
        ],
      },
      {
        id: "update",
        title: "Apply an update twice",
        blocks: [
          "A message gives the new total quantity at a level. It can repeat a previous message. Setting the same total twice should leave exactly the same state. This property is called idempotence.",
          {
            code: `// Start with level 1 occupied. Update level 3.
unsigned bits = 0b0010;
unsigned mask = 0b1000;
bits |= mask;   // 1010
bits |= mask;   // 1010 again
bits &= ~mask;  // 0010 after cancellation`,
          },
          "OR with the mask turns the chosen bit on. Complementing the mask puts a zero at that position and ones everywhere else, so AND clears only that bit. Update the quantity itself as well.",
          {
            predict:
              "Why would bits ^= mask fail on a repeated nonzero update?",
            explanation:
              "XOR flips the chosen bit every time. The first update sets it, the second clears it, and the bitmap now contradicts the positive quantity.",
          },
        ],
      },
      {
        id: "best",
        title: "Turn leading zeros into the best price",
        blocks: [
          "`std::countl_zero` from `<bit>` counts consecutive zero bits from the most significant end of an unsigned integer. If level 40 is highest, bits 63 through 41 are empty. That is 23 leading zeros.",
          {
            code: `std::uint64_t occupied = 0;
occupied |= std::uint64_t{1} << 3;
occupied |= std::uint64_t{1} << 40;

int best = 63 - std::countl_zero(occupied);
// best == 40`,
          },
          "For a 64-bit zero the count is 64. Both the literal `63` and the return value of `std::countl_zero` have type `int`, so the subtraction gives −1, the empty-book result. Using `63u` would make the subtraction unsigned.",
          "Cancel level 40 and only level 3 remains. The leading zero count becomes 60 and the lookup returns 3. This saves a scan at the cost of maintaining one extra word on every update. The fixed 64-level window is what makes that trade possible.",
        ],
      },
    ],
    experiment:
      "Replay sparse and dense books with different ratios of updates to lookups. Compare against a backwards scan for correctness after each event. Then measure the latency distribution for each workload. A bitmap for one 64-level window does not handle an unbounded price range.",
    quiz: [
      q(
        "update",
        "What happens when the same nonzero size is set twice using XOR to mark occupancy?",
        [
          "The bit can become incorrectly clear",
          "The bit stays set",
          "The price doubles",
          "The next bit is set",
        ],
        0,
        "XOR toggles the bit on every write. Repeated assignments should be idempotent.",
      ),
      q(
        "mask",
        "Which expression safely constructs the bit for level 63 on this target?",
        [
          "1 << 63",
          "std::uint64_t(1u << 63)",
          "std::uint64_t{1} << 63",
          "1u << 64",
        ],
        2,
        "The left operand needs sufficient width before the shift. A cast afterward cannot repair an invalid shift count.",
      ),
      q(
        "best",
        "What does std::countl_zero(std::uint64_t{0}) return?",
        ["−1", "64", "0", "Undefined"],
        1,
        "All 64 bits are zero. This defined zero case is useful for the empty book.",
      ),
    ],
    drill: {
      title: "Maintain a 64-level bid book",
      task: "Set the absolute quantity for a level, ignoring indices outside 0–63. Zero removes the level. Keep occupied consistent on every update. Implement best() from the bitmap in constant word operations, returning −1 when empty.",
      starter: `${orderBook}
        if (level < 64) quantity[level] = size;
    }

    int best() const {
        return -1;
    }
};`,
      solution: `${orderBook}
        if (level >= 64) return;

        quantity[level] = size;
        const auto bit = std::uint64_t{1} << level;
        if (size != 0) {
            occupied |= bit;
        } else {
            occupied &= ~bit;
        }
    }

    int best() const {
        return 63 - std::countl_zero(occupied);
    }
};`,
      hint: "Guard the index before shifting. Use a 64-bit mask and keep the subtraction signed.",
      setup: `    Bids book;
    auto replay = [] {
        Bids live;
        unsigned expected[64]{};
        for (unsigned i = 0; i < 512; ++i) {
            unsigned level = (37 * i) % 64;
            unsigned size = i % 3 == 0 ? 0 : i + 1;
            expected[level] = size;
            live.set(level, size);
            int top = -1;
            std::uint64_t bits = 0;
            for (int j = 0; j < 64; ++j) {
                if (live.quantity[j] != expected[j]) return false;
                if (expected[j] != 0) {
                    bits |= std::uint64_t{1} << j;
                    top = j;
                }
            }
            if (live.best() != top || live.occupied != bits) return false;
        }
        return true;
    };`,
      checks: [
        ["Empty book", "book.best() == -1"],
        [
          "Level zero",
          "(book.set(0, 10), book.best() == 0 && book.occupied == 1)",
        ],
        [
          "Top level and repeat update",
          "(book.set(63, 4), book.set(63, 8), book.best() == 63 && book.quantity[63] == 8)",
        ],
        [
          "Cancellation reveals next bid",
          "(book.set(63, 0), book.best() == 0 && book.occupied == 1)",
        ],
        [
          "Invalid indices and final cancellation",
          "(book.set(64, 9), book.set(0, 0), book.best() == -1 && book.occupied == 0)",
        ],
        ["512 updates match a scan", "replay()"],
      ],
    },
  },
];
