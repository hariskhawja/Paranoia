import { question as q, type Lesson } from "./model";

export const containers: Lesson[] = [
  {
    id: "reserve",
    title: "Vector growth & invalidation",
    minutes: 6,
    summary:
      "Move allocation out of the hot path and understand when addresses become invalid.",
    concept:
      "std::vector stores elements contiguously. size counts live objects. capacity counts how many elements can fit in the allocation. A push that exceeds capacity obtains new storage and constructs elements there. An amortized constant-time operation can still cause one very slow request.",
    example: `std::vector<int> ids;
ids.reserve(1024);   // still empty
ids.push_back(7);
int* first = ids.data();
ids.push_back(9);    // first still valid`,
    mechanism:
      "Reallocation invalidates all references and iterators into the old storage. Even without reallocation, push_back invalidates the old end iterator. During relocation a vector can prefer copying to a potentially throwing move when copying is available. Mark moves noexcept only when they really cannot throw.",
    experiment:
      "Log capacity changes over 10,000 pushes. Compare a single up-front reserve with reserving size()+1 on every insertion. The growth factor is an implementation choice.",
    quiz: [
      q(
        "What is the size after reserving 100 on an empty vector?",
        ["100", "1", "0", "Implementation-defined"],
        2,
        "reserve changes the available storage. It constructs no elements.",
      ),
      q(
        "What is invalidated by a push that reallocates?",
        [
          "Only end()",
          "All iterators, pointers and references into the old storage",
          "Only pointers",
          "Nothing for integers",
        ],
        1,
        "The elements live at new addresses.",
      ),
      q(
        "Which guarantee describes a sequence of ordinary push_back calls?",
        [
          "Amortized constant cost per call",
          "Every call is constant time",
          "No allocator calls",
          "Exactly doubling capacity",
        ],
        0,
        "Occasional relocation may still cost linear time.",
      ),
    ],
    drill: {
      title: "Prepare a batch buffer",
      task: "Clear the previous batch and ensure capacity for at least n ints. Preserve the allocation if it is already large enough. Do not create placeholder elements.",
      starter: `#include <vector>
#include <cstddef>

void prepare(std::vector<int>& batch, std::size_t n) {
    batch.resize(n);
}`,
      solution: `#include <vector>
#include <cstddef>

void prepare(std::vector<int>& batch, std::size_t n) {
    batch.clear();
    batch.reserve(n);
}`,
      hint: "clear ends element lifetimes but retains capacity. reserve grows only when necessary.",
      setup: `    std::vector<int> batch{1, 2};
    prepare(batch, 512);
    auto cap = batch.capacity();
    bool empty = batch.empty();
    batch.push_back(8);
    prepare(batch, 0);`,
      checks: [
        ["No placeholders", "empty"],
        ["Enough capacity", "cap >= 512"],
        ["Empty batch clears", "batch.empty()"],
        ["Storage retained", "batch.capacity() == cap"],
      ],
    },
  },
  {
    id: "span",
    title: "Contiguous ranges & spans",
    minutes: 7,
    summary: "Use a single allocation-free interface for arrays and vectors.",
    concept:
      "std::span<T> views a contiguous sequence. Unlike accepting a vector by value, passing a span by value does not copy its elements. A dynamic extent span typically stores an address and a count. A fixed extent can encode the count in its type.",
    example: `void double_all(std::span<int> xs) {
    for (int& x : xs) x *= 2;
}
int data[] = {1, 2, 3};
double_all(data);`,
    mechanism:
      "const std::span<int> prevents rebinding the view but still permits writes through it. std::span<const int> blocks writes to elements through the view. A subspan has a range precondition. In C++20 the programmer must check bounds before slicing.",
    experiment:
      "Change the loop variable to auto x. Inspect the array after the call. Then change the parameter to span<const int> and observe the diagnostic when writing through it.",
    quiz: [
      q(
        "Which view allows reading but prevents mutation through its elements?",
        [
          "const std::span<int>",
          "std::span<const int>",
          "int* const",
          "std::span<int>",
        ],
        1,
        "Const applies to the pointed-to integers.",
      ),
      q(
        "Which container supplies a contiguous range of ordinary ints?",
        [
          "std::list<int>",
          "std::deque<int> in general",
          "std::set<int>",
          "std::vector<int>",
        ],
        3,
        "A vector of int guarantees contiguous elements.",
      ),
      q(
        "What happens to a span after its owner releases the buffer?",
        [
          "It dangles",
          "It gains ownership",
          "It throws automatically",
          "It becomes empty",
        ],
        0,
        "The view carries no ownership or lifetime tracking.",
      ),
    ],
    drill: {
      title: "Normalize a prefix in place",
      task: "Set the first n elements to zero through a span. If n exceeds the range, clear the whole range. Leave the suffix untouched.",
      starter: `#include <span>
#include <algorithm>

void clear_prefix(std::span<int> xs, std::size_t n) {
    // Work directly on the original elements.
}`,
      solution: `#include <span>
#include <algorithm>

void clear_prefix(std::span<int> xs, std::size_t n) {
    for (int& value : xs.first(std::min(n, xs.size()))) {
        value = 0;
    }
}`,
      hint: "Clamp the count before taking first(count). Use a reference to mutate each element.",
      setup: `    int a[]{2, 3, 4}, b[]{7}, c[]{9};
    clear_prefix(a, 2);
    clear_prefix(b, 100);
    clear_prefix(c, 0);
    clear_prefix({}, 8);`,
      checks: [
        ["Original prefix changed", "a[0] == 0 && a[1] == 0"],
        ["Suffix preserved", "a[2] == 4"],
        ["Oversize count clamped", "b[0] == 0"],
        ["Zero leaves input alone", "c[0] == 9"],
      ],
    },
  },
];
