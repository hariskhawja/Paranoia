import { question as q, type Lesson } from "./model";

export const latency: Lesson[] = [
  {
    id: "ring",
    title: "Bounded ring buffers",
    minutes: 9,
    summary:
      "Keep queue storage fixed and replace shifting with circular indexing.",
    intro:
      "An eight-element queue holds three orders. The oldest is in slot 6. Popping it by shifting the remaining orders would do unnecessary work. Instead, keep the orders where they are and move the index that identifies the oldest one.",
    sections: [
      {
        id: "wrap",
        title: "Read the queue across the boundary",
        blocks: [
          "FIFO means first in, first out. Let `head` be the next slot to read and `count` the number of occupied slots. Start with A in slot 6, B in 7 and C in 0. In insertion order, that is A, B, C.",
          {
            code: `// Physical slot   0 1 2 3 4 5 6 7
// Stored order    C . . . . . A B
unsigned head = 6;
unsigned count = 3;
unsigned next = (head + count) % 8; // 1`,
          },
          "To push D, write it at slot 1 and increment count. To pop A, copy slot 6 to the caller’s output, advance head modulo eight, and decrement count. The old bytes of A may still be there. They are outside the live range.",
          {
            predict: "After both operations, where does the next push go?",
            explanation:
              "Head is 7 and count is 3. (7 + 3) % 8 gives slot 2. No surviving order moved.",
          },
        ],
      },
      {
        id: "mask",
        title: "Understand the power-of-two shortcut",
        blocks: [
          {
            code: `constexpr unsigned capacity = 8;
static_assert((capacity & (capacity - 1)) == 0);
unsigned index = (head + count) & (capacity - 1);`,
          },
          "Eight is binary `1000`, so seven is `0111`. Keeping the low three bits of an unsigned index gives the remainder after division by eight. For example, `1001 & 0111` leaves `0001`. This generalizes to every positive power of two.",
          "For capacity six, `6 & 5` gives 4, while `6 % 6` gives 0. Use `%` for general capacities. Modern optimizers can often turn a constant power-of-two remainder into a mask on their own.",
        ],
      },
      {
        id: "state",
        title: "Handle full and empty before indexing",
        blocks: [
          "With no elements, the next insertion index equals head. The same equality holds when count equals capacity. Keeping count lets you distinguish the two states while using all physical slots.",
          "For the four-slot drill, reject a push when count is four. Reject a pop when count is zero before writing the output parameter. On either failure leave the queue unchanged. This version has one thread. A concurrent implementation needs a protocol for the shared state.",
        ],
      },
    ],
    experiment:
      "Check assembly for % 8 versus & 7 at -O3. Benchmark long sequences with wraparound and full-queue rejections. Decide explicitly whether a real producer should block, drop or signal backpressure.",
    quiz: [
      q(
        "wrap",
        "For an eight-slot ring, head 6 and count 3, where is the next insert?",
        ["Slot 3", "Slot 7", "Slot 1", "Slot 2"],
        2,
        "Nine modulo eight is one.",
      ),
      q(
        "mask",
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
        "state",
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
    minutes: 9,
    summary:
      "Calculate a percentile and learn what a throughput average can hide.",
    intro:
      "A run contains 98 requests taking 10 microseconds each, one taking 100 and one taking 1,000. The mean is 20.8 microseconds. If you have to meet a latency budget for 99% of requests, the mean answers the wrong question.",
    sections: [
      {
        id: "rank",
        title: "Locate the request at the percentile",
        blocks: [
          "Use the nearest-rank definition. Sort the N samples from fastest to slowest. The one-based rank is `ceil(0.99 × N)`. For 100 requests, rank 99 is the 100-microsecond observation. The 1,000-microsecond outlier is the maximum. C++ counts indices from zero, so rank 99 sits at index 98.",
          {
            code: `// For n > 0, integer division rounds down.
auto rank = n - n / 100;
auto index = rank - 1;`,
          },
          "Up to one percent of samples may lie above the selected value. For integer N, subtracting the whole number of samples allowed above it gives the same rank as rounding 99% up. This also avoids overflowing a multiplication by 99.",
          {
            predict: "Which value is p99 for just 12 observations?",
            explanation:
              "The maximum. Integer division gives 12 / 100 = 0, so the rank is 12. Small samples tell you very little about a rare tail.",
          },
        ],
      },
      {
        id: "selection",
        title: "Select one value without sorting everything",
        blocks: [
          {
            code: `#include <algorithm>
#include <vector>

std::vector<int> times{90, 10, 70, 20, 40};
auto middle = times.begin() + 2;
std::nth_element(times.begin(), middle, times.end());
// *middle == 40`,
          },
          "`std::nth_element` puts the chosen position at its sorted value. The groups before and after it need not be internally sorted. Here you know the middle value, even if the first two values appear in either order. The algorithm mutates its input and uses linear comparisons on average.",
          "For the drill use the p99 index instead of 2. Handle the empty range before subtracting one, because an unsigned index would wrap. If time order matters for later analysis, select on a copy outside the measured region.",
        ],
      },
      {
        id: "clock",
        title: "Measure elapsed time with a steady clock",
        blocks: [
          {
            code: `using Clock = std::chrono::steady_clock;
const auto start = Clock::now();
process_one();
const auto elapsed = Clock::now() - start;`,
          },
          "`std::chrono::steady_clock` from `<chrono>` is monotonic. Its readings cannot go backwards when a wall clock is corrected. Subtract the readings to get a duration. Clock resolution, measurement overhead and preemption can still affect short samples.",
          "Keep logging and percentile calculation outside the timed operation. If a load generator waits for each reply before sending another request, a stall can prevent it from sending requests that would have queued. That measurement bias is called coordinated omission.",
        ],
      },
    ],
    experiment:
      "Run the native experiment included in this repository. Warm up, repeat, preserve a visible result and record the compiler flags and CPU. A generator that waits for each reply before scheduling the next request can miss queueing during stalls, known as coordinated omission.",
    quiz: [
      q(
        "rank",
        "With 100 sorted samples, which zero-based index gives nearest-rank p99?",
        ["99", "98", "97", "100"],
        1,
        "The one-based rank is 99. Subtract one for indexing.",
      ),
      q(
        "selection",
        "Which algorithm finds an order statistic without fully sorting?",
        ["std::accumulate", "std::find", "std::nth_element", "std::reverse"],
        2,
        "nth_element places the chosen element at its sorted position and partitions the rest.",
      ),
      q(
        "clock",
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
