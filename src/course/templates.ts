import { question as q, type Lesson } from "./model";

export const templates: Lesson[] = [
  {
    id: "forward",
    title: "Perfect forwarding",
    minutes: 8,
    summary: "Preserve overload selection through a generic wrapper.",
    concept:
      "When T is deduced for a parameter T&&, an lvalue of type Widget deduces T as Widget&. Reference collapsing makes Widget& && into Widget&. An rvalue deduces T as Widget, making the parameter Widget&&. A named parameter is still an lvalue inside the function.",
    example: `template<class T>
decltype(auto) relay(T&& value) {
    return handle(std::forward<T>(value));
}`,
    mechanism:
      "std::forward<T> casts according to the original deduction. std::move would also treat a caller’s lvalue as expendable. decltype(auto) deduces the exact return type, including a reference. Preserving a reference does not extend the target’s lifetime.",
    experiment:
      "Write three handle overloads for int&, const int& and int&&. Compare plain value, move and forward inside the wrapper. Check both selected overloads and the deduced return type.",
    quiz: [
      q(
        "For template<class T> void f(T&&), what is T when passed an int lvalue?",
        ["int", "int&&", "int&", "const int"],
        2,
        "The forwarding-reference deduction rule preserves the lvalue reference.",
      ),
      q(
        "What is the collapsed type of Widget& && via an alias?",
        ["Widget&", "Widget&&", "Widget", "Ill-formed in an alias"],
        0,
        "An lvalue reference wins a collapse. Only two rvalue references produce an rvalue reference.",
      ),
      q(
        "Which spelling forwards with the original value category?",
        [
          "value",
          "std::move(value)",
          "static_cast<T>(value)",
          "std::forward<T>(value)",
        ],
        3,
        "The deduced template parameter carries the original category.",
      ),
    ],
    drill: {
      title: "Preserve overload selection",
      task: "Change relay so all three inputs reach the matching select_value overload. Keep the overloads unchanged.",
      starter: `#include <utility>

int select_value(int&) { return 1; }
int select_value(const int&) { return 2; }
int select_value(int&&) { return 3; }

template<class T>
int relay(T&& value) {
    return select_value(value);
}`,
      solution: `#include <utility>

int select_value(int&) { return 1; }
int select_value(const int&) { return 2; }
int select_value(int&&) { return 3; }

template<class T>
int relay(T&& value) {
    return select_value(std::forward<T>(value));
}`,
      hint: "Pass the deduced type T explicitly to the forwarding utility.",
      setup: "    int a = 4; const int b = 5;",
      checks: [
        ["Mutable lvalue", "relay(a) == 1"],
        ["Const lvalue", "relay(b) == 2"],
        ["Temporary", "relay(6) == 3"],
        ["Explicit xvalue", "relay(std::move(a)) == 3"],
      ],
    },
  },
  {
    id: "constexpr",
    title: "Concepts & constant evaluation",
    minutes: 8,
    summary:
      "Reject invalid types at compile time and express a bit-level invariant.",
    concept:
      "Concepts constrain the candidates considered during overload resolution. std::unsigned_integral includes bool, which is often undesirable for a capacity. Add a second constraint when the mathematical rule excludes a type.",
    example: `template<std::unsigned_integral T>
    requires (!std::same_as<T, bool>)
constexpr T low_bit(T value) {
    return value & (T{0} - value);
}`,
    mechanism:
      "A constexpr function can execute at runtime. A static_assert requires a constant expression, so it exercises compile-time evaluation. consteval makes an ordinary potentially evaluated call an immediate invocation in typical use. A power of two has one set bit. Subtracting one clears that bit and sets every lower bit.",
    experiment:
      "Compare static_assert with a call on a value read from input. Inspect optimized assembly for the runtime case before assuming the expression compiles to one instruction.",
    quiz: [
      q(
        "Which call must be usable as a constant expression?",
        [
          "Every constexpr function call",
          "A condition inside static_assert",
          "A call with const arguments",
          "Every inline call",
        ],
        1,
        "constexpr makes constant evaluation possible. static_assert demands it.",
      ),
      q(
        "Which extra type satisfies std::unsigned_integral?",
        ["double", "void", "bool", "int&"],
        2,
        "bool is integral and is not a signed integral type.",
      ),
      q(
        "For nonzero unsigned x, what does x & (x - 1) clear?",
        [
          "The lowest set bit",
          "Every bit",
          "The sign bit",
          "The highest set bit",
        ],
        0,
        "The borrow flips the lowest one to zero. AND removes the lower ones introduced by subtraction.",
      ),
    ],
    drill: {
      title: "Validate ring capacities",
      task: "Implement a constexpr predicate accepting only unsigned integral types except bool. Return true for nonzero powers of two. The tests check both the constraint and constant evaluation.",
      starter: `#include <concepts>

template<class T>
constexpr bool valid(T n) {
    return false;
}`,
      solution: `#include <concepts>

template<std::unsigned_integral T>
    requires (!std::same_as<T, bool>)
constexpr bool valid(T n) {
    return n != 0 && (n & (n - 1)) == 0;
}`,
      hint: "Exclude zero explicitly. Constrain the parameter using std::unsigned_integral and a requires clause.",
      setup: `    auto accepts = []<class T>(T n) {
        return requires { valid(n); };
    };
    constexpr bool power = valid(1024u);`,
      checks: [
        ["Powers accepted", "power && valid(1u) && valid(1ull << 40)"],
        ["Zero and composites rejected", "!valid(0u) && !valid(12u)"],
        ["Signed and floating types excluded", "!accepts(-1) && !accepts(0.5)"],
        ["Bool excluded", "!accepts(true)"],
      ],
    },
  },
];
