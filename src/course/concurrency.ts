import { question as q, type Lesson } from "./model";

export const concurrency: Lesson[] = [
  {
    id: "publish",
    title: "Acquire & release ordering",
    minutes: 9,
    summary:
      "Publish a payload between threads and reason about the happens-before relationship.",
    concept:
      "An atomic flag can coordinate access to a separate non-atomic payload. In a one-shot handoff, write the payload first, then store true with release ordering. A reader that observes that store through an acquire load can safely read the earlier payload write, assuming there are no further writers.",
    example: `int payload = 0;
std::atomic<bool> ready{false};

// Producer                 // Consumer
payload = 42;               // if (ready.load(
ready.store(true,           //     std::memory_order_acquire))
  std::memory_order_release); //     use(payload);`,
    mechanism:
      "The release store synchronizes with an acquire load that reads its value. Sequencing on each thread completes the chain. Relaxed ordering on both sides only gives atomicity for the flag. It does not establish a happens-before edge for the payload. Reusing the slot requires a second protocol to prevent overwriting data still in use.",
    experiment:
      "Draw the four events as two columns and connect sequenced-before and synchronizes-with edges. Test native threaded variants under ThreadSanitizer on a supported platform. A passing run alone cannot prove correctness.",
    quiz: [
      q(
        "A producer publishes a flag once with a release store. What makes the consumer’s acquire load synchronize with it?",
        [
          "Any load of the same type",
          "Reading the value from the release store",
          "Waiting long enough",
          "Using volatile",
        ],
        1,
        "In this one-shot example the load must observe the release store.",
      ),
      q(
        "What does memory_order_relaxed guarantee for an atomic counter?",
        [
          "Visibility of every earlier unrelated write",
          "A global lock",
          "Atomic access and a modification order for that object",
          "No cache traffic",
        ],
        2,
        "Relaxed atomic operations still participate in that atomic object’s modification order.",
      ),
      q(
        "A producer sets a ready flag to publish a non-atomic payload. Can it immediately overwrite the payload without waiting for the consumer?",
        [
          "No, the reader might still access it",
          "Yes, release locks the payload",
          "Yes, acquire makes a copy",
          "Only with volatile",
        ],
        0,
        "The producer needs evidence that the reader has finished before reuse.",
      ),
    ],
    drill: {
      title: "Choose publication orders",
      task: "Return the weakest release store and acquire load orders for the one-shot handoff. The tests check your selected orders and single-threaded behavior. They cannot prove concurrent safety.",
      starter: `#include <atomic>

constexpr auto publish_order() {
    return std::memory_order_relaxed;
}

constexpr auto observe_order() {
    return std::memory_order_relaxed;
}`,
      solution: `#include <atomic>

constexpr auto publish_order() {
    return std::memory_order_release;
}

constexpr auto observe_order() {
    return std::memory_order_acquire;
}`,
      hint: "The store publishes earlier writes. The reader must acquire before accessing them.",
      setup: `    std::atomic<bool> ready{false};
    ready.store(true, publish_order());`,
      checks: [
        ["Producer releases", "publish_order() == std::memory_order_release"],
        ["Consumer acquires", "observe_order() == std::memory_order_acquire"],
        ["Flag visible on this thread", "ready.load(observe_order())"],
      ],
    },
  },
  {
    id: "sharing",
    title: "False sharing & cache lines",
    minutes: 7,
    summary:
      "Separate independent writes to limit coherence traffic between cores.",
    concept:
      "Two threads can update distinct counters without a C++ data race yet still interfere in hardware. If both words occupy one cache line, the coherence protocol may repeatedly transfer write permission between cores. That performance problem is false sharing.",
    example: `struct alignas(64) Counter {
    std::atomic<unsigned> value{0};
};
Counter counters[2];`,
    mechanism:
      "Alignment applies to each Counter object. Its size must support that alignment in an array. Aligning only the outer array will not separate adjacent scalar elements. A 64-byte line is a target assumption. Padding raises memory use and may harm read-mostly work.",
    experiment:
      "On native hardware, pin two writers to different physical cores and compare packed counters with separated counters using relaxed increments. Inspect coherence events where supported. Compare against a single-thread control.",
    quiz: [
      q(
        "Two cores write different words on the same cache line. What can suffer?",
        [
          "Type safety",
          "Coherence traffic",
          "Object lifetime",
          "Template deduction",
        ],
        1,
        "Exclusive write ownership is usually tracked at cache-line granularity.",
      ),
      q(
        "Which declaration separates array elements for a target with 64-byte lines?",
        [
          "alignas(64) int a[2]",
          "volatile int a[2]",
          "int a[2]",
          "An array of alignas(64) wrapper objects",
        ],
        3,
        "Aligning the array alone only controls its start.",
      ),
      q(
        "What is a likely cost of padding each counter?",
        [
          "A larger working set",
          "Loss of atomicity",
          "A data race",
          "Automatic locking",
        ],
        0,
        "More bytes per counter can reduce cache density and increase TLB pressure.",
      ),
    ],
    drill: {
      title: "Isolate writer counters",
      task: "Apply a 64-byte alignment requirement to the Counter type. Keep value atomic and zero-initialized. Target a stride of exactly one 64-byte line.",
      starter: `#include <atomic>

struct Counter {
    std::atomic<unsigned> value{0};
};`,
      solution: `#include <atomic>

struct alignas(64) Counter {
    std::atomic<unsigned> value{0};
};`,
      hint: "The alignment specifier goes after struct and before the type name.",
      setup: "    Counter a[2];",
      checks: [
        ["Type aligned", "alignof(Counter) == 64"],
        ["One line per element", "sizeof(Counter) == 64"],
        [
          "Independent counters",
          "a[0].value.fetch_add(1) == 0 && a[1].value.load() == 0",
        ],
      ],
    },
  },
];
