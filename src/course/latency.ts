import { question as q, type Lesson } from "./model";

export const latency: Lesson[] = [
  {
    id: "ring",
    title: "Bounded ring buffers",
    minutes: 9,
    summary:
      "Keep queue storage fixed and replace shifting with circular indexing.",
    concept:
      "Erasing the first element of a vector shifts its suffix. For a bounded FIFO, allocate slots once and keep a head index plus an occupancy count. The next insertion uses (head + count) modulo capacity. The count distinguishes empty from full when the indices coincide.",
    example: `constexpr unsigned capacity = 8;
static_assert((capacity & (capacity - 1)) == 0);
unsigned index = (head + count) & (capacity - 1);`,
    mechanism:
      "For a power-of-two capacity, masking the low bits gives the same remainder as unsigned modulo. Optimizers often make this substitution already. Removing data movement and allocation is the larger design change. This single-threaded representation needs a separate synchronization design for concurrent access.",
    experiment:
      "Check assembly for % 8 versus & 7 at -O3. Benchmark long sequences with wraparound and full-queue rejections. Decide explicitly whether a real producer should block, drop or signal backpressure.",
    quiz: [
      q(
        "For an eight-slot ring, head 6 and count 3, where is the next insert?",
        ["Slot 3", "Slot 7", "Slot 1", "Slot 2"],
        2,
        "Nine modulo eight is one.",
      ),
      q(
        "When is unsigned i & (N - 1) equivalent to i % N for every i?",
        [
          "When N is even",
          "When N is a positive power of two",
          "When N is prime",
          "For any positive N",
        ],
        1,
        "A power of two makes N - 1 a mask of consecutive low bits.",
      ),
      q(
        "Why track an occupancy count in a circular FIFO with wrapped indices?",
        [
          "To distinguish full and empty with all slots usable",
          "To guarantee thread safety",
          "To avoid alignment",
          "To make slots atomic",
        ],
        0,
        "Both states can have identical wrapped head and tail indices.",
      ),
    ],
    drill: {
      title: "Implement a four-slot FIFO",
      task: "Complete push and pop without allocations or shifting. Reject pushes when full. An empty pop must return false and leave out untouched. Preserve insertion order after wraparound.",
      starter: `struct Ring {
    int data[4]{};
    unsigned head = 0, count = 0;

    bool push(int x) {
        return false;
    }

    bool pop(int& out) {
        return false;
    }
};`,
      solution: `struct Ring {
    int data[4]{};
    unsigned head = 0, count = 0;

    bool push(int x) {
        if (count == 4) return false;
        data[(head + count) % 4] = x;
        ++count;
        return true;
    }

    bool pop(int& out) {
        if (!count) return false;
        out = data[head];
        head = (head + 1) % 4;
        --count;
        return true;
    }
};`,
      hint: "Check boundary conditions first. Popping advances the head. Pushing only changes count and a single slot.",
      setup: "    Ring r; int x = 9;",
      checks: [
        ["Empty pop leaves output", "!r.pop(x) && x == 9"],
        [
          "All slots usable",
          "r.push(1) && r.push(2) && r.push(3) && r.push(4)",
        ],
        ["Reject overflow", "!r.push(5)"],
        ["Wrap around", "r.pop(x) && x == 1 && r.push(6)"],
        [
          "FIFO order",
          "r.pop(x) && x == 2 && r.pop(x) && x == 3 && r.pop(x) && x == 4 && r.pop(x) && x == 6 && !r.pop(x)",
        ],
      ],
    },
  },
  {
    id: "tail",
    title: "Measuring tail latency",
    minutes: 8,
    summary:
      "Calculate a percentile and learn what a throughput average can hide.",
    concept:
      "A mean can hide rare pauses due to allocation, scheduling or page faults. For the nearest-rank p99 of N positive-count observations, sort ascending and choose the one-based rank ceil(99 × N / 100). State your convention because tools interpolate differently.",
    example: `// Nearest rank, n > 0
auto rank = n - n / 100;
auto index = rank - 1;
std::nth_element(first, first + index, last);`,
    mechanism:
      "The identity ceil(0.99 n) = n − floor(n / 100) avoids intermediate multiplication overflow. nth_element partitions around the requested element in average linear time without fully sorting. It mutates the range. Keep measurement samples out of the timed path and analyze them afterward.",
    experiment:
      "Run the native experiment included in this repository. Warm up, repeat, preserve a visible result and record the compiler flags and CPU. A generator that waits for each reply before scheduling the next request can miss queueing during stalls, known as coordinated omission.",
    quiz: [
      q(
        "With 100 sorted samples, which zero-based index gives nearest-rank p99?",
        ["99", "98", "97", "100"],
        1,
        "The one-based rank is 99. Subtract one for indexing.",
      ),
      q(
        "Which algorithm finds an order statistic without fully sorting?",
        ["std::accumulate", "std::find", "std::nth_element", "std::reverse"],
        2,
        "nth_element places the chosen element at its sorted position and partitions the rest.",
      ),
      q(
        "Why use a monotonic clock for elapsed time?",
        [
          "It cannot move backward with a wall-clock adjustment",
          "It prevents preemption",
          "It removes cache misses",
          "It always has nanosecond accuracy",
        ],
        0,
        "Monotonicity avoids backward jumps. Clock overhead and resolution still matter.",
      ),
    ],
    drill: {
      title: "Select p99 without a full sort",
      task: "Return nearest-rank p99 from mutable samples, or 0 for empty input. Use partial selection and avoid floating point. Tests check the values. Review algorithmic cost separately.",
      starter: `#include <algorithm>
#include <vector>

int p99(std::vector<int>& samples) {
    return 0;
}`,
      solution: `#include <algorithm>
#include <vector>

int p99(std::vector<int>& samples) {
    if (samples.empty()) return 0;
    auto n = samples.size();
    auto it = samples.begin() + (n - n / 100 - 1);
    std::nth_element(samples.begin(), it, samples.end());
    return *it;
}`,
      hint: "After handling the empty case, compute the iterator at rank minus one and partition around it.",
      setup: `    std::vector<int> empty, one{42}, a{5, 13, 1}, b, c;
    for (int i = 100; i; --i) b.push_back(i);
    c = b;
    c.push_back(101);`,
      checks: [
        ["Empty and singleton", "p99(empty) == 0 && p99(one) == 42"],
        ["Small sample", "p99(a) == 13"],
        ["100 samples", "p99(b) == 99"],
        ["101 samples", "p99(c) == 100"],
      ],
    },
  },
];
