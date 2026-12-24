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
    minutes: 8,
    summary:
      "Decode a price field directly from a packet and reject malformed input without exceptions.",
    concept:
      "A feed already expressed in integer ticks needs no floating-point conversion. Work directly on the view of the field. std::from_chars takes a half-open range and reports an error code and a pointer to the first unconsumed byte. A valid numeric prefix can still leave junk in the field.",
    example: `std::string_view field = "125X";
unsigned value = 0;
auto end = field.data() + field.size();
auto result = std::from_chars(field.data(), end, value);
// result.ec == std::errc{}
// value == 125, but result.ptr points to 'X'`,
    mechanism:
      "Integer from_chars skips no whitespace and accepts no leading plus sign. For an unsigned target a minus sign is also invalid. Overflow reports result_out_of_range. Parsing into a temporary lets you leave the caller's previous price untouched even when conversion succeeds on a prefix. Check the pointer and the error code before committing.",
    experiment:
      "Generate alternating valid and malformed fields. Compare this approach with constructing a temporary string and parsing it. Check equal acceptance rules and outputs before timing. Separate valid data from an error-heavy workload.",
    quiz: [
      q(
        "What must hold for complete consumption of a nonempty decimal field?",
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
        "Which input succeeds as a complete base-10 unsigned integer?",
        ["+15", " 15", "15.0", "0015"],
        3,
        "Leading zeros are ordinary decimal digits here. Whitespace and a leading plus are not consumed.",
      ),
      q(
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
    concept:
      "Imagine 64 adjacent bid prices numbered 0 through 63, each storing an aggregate quantity. Scanning from the top can inspect 64 empty entries after a cancellation. Keep one occupancy bit per price. The highest set bit identifies the best bid. This trades extra work on writes for a bounded lookup over a single word.",
    example: `std::uint64_t occupied = 0;
occupied |= std::uint64_t{1} << 3;
occupied |= std::uint64_t{1} << 40;

int best = 63 - std::countl_zero(occupied);
// best == 40`,
    mechanism:
      "After each update, bit i must equal (quantity[i] != 0). OR sets a bit and AND with its complement clears it. XOR toggles and fails on repeated updates. With a 64-bit input std::countl_zero(0) returns 64, so the signed expression 63 − 64 yields the empty sentinel −1. Using a 64-bit left operand matters before shifting by 32 or more.",
    experiment:
      "Replay sparse and dense books with different ratios of updates to lookups. Compare against a backwards scan for correctness after each event. Then measure the latency distribution for each workload. A bitmap for one 64-level window does not handle an unbounded price range.",
    quiz: [
      q(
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
