import { question as q, type Lesson } from "./model";

export const templates: Lesson[] = [
  {
    id: "forward",
    title: "Perfect forwarding",
    minutes: 9,
    summary: "Preserve overload selection through a generic wrapper.",
    intro:
      "A logging wrapper calls a function that has separate overloads for a mutable object, a read-only object and a disposable temporary. Adding the wrapper silently changes which overload runs. To fix it, trace two steps separately. What type did the compiler deduce, and what expression reached the next call?",
    sections: [
      {
        id: "deduce",
        title: "Track what the caller passed",
        blocks: [
          {
            code: `int route(int&)       { return 1; }
int route(const int&) { return 2; }
int route(int&&)      { return 3; }

int n = 4;
const int c = 5;
route(n);  // 1
route(c);  // 2
route(6);  // 3`,
          },
          "A parameter `T&&` where `T` is a deduced, unqualified template parameter is a forwarding reference. When the argument is an lvalue, deduction remembers that fact inside `T`. For `n`, T becomes `int&`. For `c`, T becomes `const int&`. For the temporary `6`, T becomes `int`. A fixed `int&&` parameter has no such deduction step.",
        ],
      },
      {
        id: "collapse",
        title: "Substitute the deduced type",
        blocks: [
          "Substituting `T = int&` into `T&&` combines two references. C++ resolves the combination through reference collapsing. If either reference is an lvalue reference, the result is an lvalue reference. Two rvalue references collapse to an rvalue reference.",
          {
            code: `using L = int&;
using R = int&&;
using A = L&&; // int&
using B = R&;  // int&
using C = R&&; // int&&`,
          },
          "The aliases demonstrate the rule without writing a forbidden reference-to-reference declaration directly. The same rule applies to a class such as `Widget`.",
        ],
      },
      {
        id: "restore",
        title: "Restore the original category at the call",
        blocks: [
          {
            code: `#include <utility>

template<class T>
int logged(T&& x) {
    return route(std::forward<T>(x));
}`,
          },
          "Inside `logged`, `x` is a named variable. The expression `x` is an lvalue even if its declared type is `int&&`. Plain `route(x)` therefore loses the temporary case. `std::move(x)` has the opposite problem. It also treats the caller’s mutable lvalue as expendable.",
          {
            predict:
              "Which overload does logged(6) reach if you remove std::forward and use route(x)?",
            explanation:
              "It calls route(int&) and returns 1. The named x is a mutable lvalue. Forwarding with T = int restores int&& and selects overload 3.",
          },
          "`std::forward<T>(x)` casts according to the deduced T. When T is `int&`, collapsing keeps the lvalue. In a generic wrapper, `decltype(auto)` can also preserve a reference returned by the callee. You still need a live object behind that reference.",
        ],
      },
    ],
    experiment:
      "Write three handle overloads for int&, const int& and int&&. Compare plain value, move and forward inside the wrapper. Check both selected overloads and the deduced return type.",
    quiz: [
      q(
        "deduce",
        "For template<class T> void f(T&&), what is T when passed an int lvalue?",
        ["int", "int&&", "int&", "const int"],
        2,
        "The forwarding-reference deduction rule preserves the lvalue reference.",
      ),
      q(
        "collapse",
        "What is the collapsed type of Widget& && via an alias?",
        ["Widget&", "Widget&&", "Widget", "Ill-formed in an alias"],
        0,
        "An lvalue reference wins a collapse. Only two rvalue references produce an rvalue reference.",
      ),
      q(
        "restore",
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
    minutes: 9,
    summary:
      "Reject invalid types at compile time and express a bit-level invariant.",
    intro:
      "A ring buffer that uses a mask needs a positive power-of-two capacity. There are two different mistakes to catch. Passing a floating-point value is a type error. Passing 12u is a valid type with an unsuitable value. Put those checks in different places.",
    sections: [
      {
        id: "constraints",
        title: "Reject unsuitable types before the call",
        blocks: [
          "A concept is a compile-time predicate. Using it on a template parameter restricts which arguments can select that overload. The concept `std::unsigned_integral` accepts integral types for which the signed-integral concept is false. That surprisingly includes `bool`.",
          {
            code: `#include <concepts>

template<std::unsigned_integral T>
    requires (!std::same_as<T, bool>)
constexpr bool positive(T n) {
    return n > 0;
}`,
          },
          "Read the second line as an extra condition. `std::same_as<T, bool>` is true exactly for bool here. The exclamation mark excludes it. `positive(4u)` is viable. `positive(4)`, `positive(true)` and `positive(4.0)` have no matching overload. Returning false inside the function would still allow those calls to compile.",
        ],
      },
      {
        id: "compile",
        title: "Know when evaluation must happen",
        blocks: [
          {
            code: `static_assert(positive(4u)); // checked during compilation

bool inspect(unsigned input) {
    return positive(input);  // runtime input is fine
}`,
          },
          "`constexpr` permits constant evaluation. It also allows a normal call on runtime data. A `static_assert` condition must be a constant expression and must evaluate to true for compilation to succeed. Declaring a variable `const` only prevents later modification. Its initial value can still come from a network packet.",
        ],
      },
      {
        id: "bits",
        title: "Prove the one-bit test",
        blocks: [
          "Write 12 as `1100` in binary. Subtracting one borrows across the trailing zeros, giving `1011`. Bitwise AND keeps a bit only if both operands have it. The result `1000` has lost the lowest set bit. Higher set bits survive.",
          {
            code: `// 12: 1100 & 1011 = 1000
//  8: 1000 & 0111 = 0000
//  1: 0001 & 0000 = 0000`,
          },
          {
            predict:
              "Why does checking only (n & (n - 1)) == 0 accidentally accept zero?",
            explanation:
              "Every bit in zero is clear, so AND with any value yields zero. Check n != 0 explicitly.",
          },
          "A positive power of two has exactly one set bit. Clearing that bit leaves zero. In the drill combine this value test with the type constraint, then check both a constant call and an ordinary runtime call.",
        ],
      },
    ],
    experiment:
      "Compare static_assert with a call on a value read from input. Inspect optimized assembly for the runtime case before assuming the expression compiles to one instruction.",
    quiz: [
      q(
        "compile",
        "Which context requires constant evaluation?",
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
        "constraints",
        "Which of these types satisfies std::unsigned_integral?",
        ["double", "void", "bool", "int&"],
        2,
        "bool is integral and is not a signed integral type.",
      ),
      q(
        "bits",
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
