import { question as q, type Lesson } from "./model";

const increment = `#include <atomic>

bool reserve(std::atomic<unsigned>& used, unsigned limit) {`;

const queue = `#include <atomic>

struct Queue {
    int slots[4]{};
    std::atomic<unsigned> head{0};
    std::atomic<unsigned> tail{0};

    bool push(int value) {`;

export const lockfree: Lesson[] = [
  {
    id: "cas",
    title: "Compare-and-exchange loops",
    minutes: 10,
    summary:
      "Make a conditional reservation with one atomic transition and a retry loop.",
    intro:
      "Two workers each want the last available slot. Both load 1. Both decide there’s room. If each now performs an atomic decrement, the first gets the slot and the second wraps an unsigned zero to its maximum. Each operation was atomic, yet the reservation rule failed.",
    sections: [
      {
        id: "expected",
        title: "Make the update conditional",
        blocks: [
          "Compare-and-exchange (CAS) puts the check and the change into one atomic operation. Pass a mutable local variable holding the value you expect, followed by the value you want to store. Here `available` is a shared `std::atomic<unsigned>`.",
          {
            code: `unsigned seen = available.load(std::memory_order_relaxed);
while (seen != 0) {
    if (available.compare_exchange_weak(
            seen, seen - 1, std::memory_order_relaxed)) {
        return true;
    }
}
return false;`,
          },
          "On success the operation stored the desired value and returns true. On a mismatch it leaves the shared counter alone, copies the observed value into the first argument, and returns false. That’s why `seen` must be a variable.",
          "Trace the last slot again. Both workers have `seen == 1`. The winner stores zero. The loser compares against 1, observes zero, and gets zero back in `seen`. The loop condition now fails, so the loser leaves without subtracting.",
        ],
      },
      {
        id: "retry",
        title: "Recheck the limit after every failure",
        blocks: [
          "The weak form of CAS can also fail spuriously. Even if the value matches, the operation may return false. If `seen` stays positive, the loop simply tries again. A real mismatch may require a different desired value.",
          {
            predict:
              "You expected 6 slots, but a failed CAS reports 4. What value should the next attempt try to store?",
            explanation:
              "3. Compute the desired value from the refreshed observation. Reusing the old proposal of 5 would increase the number of available slots.",
          },
          "In the drill the counter tracks slots already used, so the direction reverses. Compare `seen` to the limit on each iteration and compute the proposed increment inside the loop. Relaxed ordering suffices here because this counter alone represents the reservation. Publishing a separate payload requires more ordering.",
        ],
      },
      {
        id: "progress",
        title: "Ask whose progress is guaranteed",
        blocks: [
          "Suppose worker A keeps winning the race. Worker B takes steps and repeatedly loses. The system completes operations, but B might starve. That can happen in a lock-free algorithm. Wait-free progress is stronger. Each caller must finish in a bounded number of its own steps.",
          "`used.is_lock_free()` tells you about this atomic object on this target. Even a lock-free primitive cannot guarantee that your entire retry loop is wait-free. Track retries per worker when investigating long delays.",
        ],
      },
    ],
    experiment:
      "Run the native concurrency checks in the README. Compare the result with the limit. Instrument failed retries separately and vary the number of competing workers. Check is_lock_free() on each target before making a lock-free claim.",
    quiz: [
      q(
        "expected",
        "Another thread moved the counter from 5 to 7 before your CAS expecting 5. What does a failed CAS do to expected if it observes 7?",
        ["Leaves 5", "Stores 6", "Stores 7", "Sets it to zero"],
        2,
        "Failure performs a load and reports the value through the expected argument.",
      ),
      q(
        "retry",
        "Why is compare_exchange_weak usually placed in a loop?",
        [
          "It can fail even when the values match",
          "It always adds one",
          "It releases the CPU",
          "It works only on pointers",
        ],
        0,
        "Spurious failure is allowed. The loop must also handle real changes by other threads.",
      ),
      q(
        "progress",
        "What distinguishes lock-free progress from wait-free progress?",
        [
          "They are synonyms",
          "Lock-free operations never retry",
          "Wait-free code can never use atomics",
          "System-wide progress can still allow individual starvation",
        ],
        3,
        "Lock-free progress need not bound the number of steps taken by a particular caller.",
      ),
    ],
    drill: {
      title: "Reserve one slot under contention",
      task: "Increment used only if it is strictly below limit. Return true exactly when you incremented. Use a CAS loop with relaxed ordering for this standalone counter. Browser checks are sequential. The native harness runs competing callers.",
      starter: `${increment}
    used.fetch_add(1, std::memory_order_relaxed);
    return true;
}`,
      solution: `${increment}
    unsigned seen = used.load(std::memory_order_relaxed);
    while (seen < limit) {
        if (used.compare_exchange_weak(
                seen, seen + 1, std::memory_order_relaxed)) {
            return true;
        }
    }
    return false;
}`,
      hint: "Pass a mutable expected value. Let the failed operation refresh it before the next comparison with limit.",
      setup: `    std::atomic<unsigned> used{0};
    std::atomic<unsigned> high{~0u - 1u};`,
      checks: [
        ["Zero capacity", "!reserve(used, 0) && used.load() == 0"],
        [
          "Successful reservations",
          "reserve(used, 2) && reserve(used, 2) && used.load() == 2",
        ],
        [
          "Full or reduced limit",
          "!reserve(used, 2) && !reserve(used, 1) && used.load() == 2",
        ],
        [
          "No wrap at maximum",
          "reserve(high, ~0u) && !reserve(high, ~0u) && high.load() == ~0u",
        ],
      ],
    },
  },
  {
    id: "spsc",
    title: "Single-producer queues",
    minutes: 12,
    summary:
      "Build a bounded single-producer, single-consumer queue with two publication edges.",
    intro:
      "A feed thread produces sequence numbers. A strategy thread reads them in order. A ring lets both threads reuse a fixed array indefinitely. The key question is when each thread has permission to touch a slot.",
    sections: [
      {
        id: "gap",
        title: "Reserve one slot to distinguish full from empty",
        blocks: [
          "The consumer’s `head` points to the next unread item. The producer’s `tail` points to the next insertion position. Both begin at zero. On a four-slot ring `(index + 1) % 4` advances one position, wrapping 3 to 0.",
          {
            code: `// Action       head  tail   pending slots in FIFO order
// start          0     0    empty
// push A,B,C     0     3    0 1 2
// pop A,B        2     3    2
// push D         2     0    2 3`,
          },
          "Equal indices mean empty. If we allowed all four slots to fill, the indices would also be equal when full. Keep one slot unused and reject a push whenever advancing `tail` would reach `head`.",
          {
            predict:
              "After pushing E in this trace, which slot would the next push try to use?",
            explanation:
              "E goes into slot 0. Tail becomes 1 and head is 2. Advancing from 1 would hit head, so the producer must leave slot 1 unused.",
          },
        ],
      },
      {
        id: "publish",
        title: "Order the handoff in both directions",
        blocks: [
          "Only the producer writes `tail`, so it can load its own cursor with `std::memory_order_relaxed`. It loads the consumer’s `head` with acquire before deciding it has space. The consumer does the mirror image, loading its own `head` relaxed and `tail` with acquire.",
          "These are the success paths after checking for full or empty. The payload slots are ordinary integers.",
          {
            code: `// Producer
slots[t] = value;
tail.store(next, std::memory_order_release);

// Consumer, after an acquire load of tail shows data
out = slots[h];
head.store((h + 1) % 4, std::memory_order_release);`,
          },
          "The producer writes a value before releasing `tail`. When the consumer acquires the published tail, it can read the corresponding value. Reversing the first two lines would allow the consumer to see that data is ready before it has been written.",
          "The return trip matters too. The consumer finishes reading before releasing `head`. The producer acquires that progress before reusing the storage. A stale peer index can lead to a conservative full or empty result. On empty, return before changing the caller’s output.",
        ],
      },
      {
        id: "writers",
        title: "Know what breaks with a second producer",
        blocks: [
          "Suppose two producers both load `tail == 0` and both see space. Each writes to `slots[0]` and stores 1 to `tail`. The payload writes race and only one position was published. Stronger ordering on those stores alone cannot reserve distinct positions.",
          "That’s the single-producer, single-consumer (SPSC) constraint. Browser checks exercise wraparound, full and empty behavior. You need the ordering argument above even when every sequential test passes.",
        ],
      },
    ],
    experiment:
      "Run the native harness with a producer and consumer. It checks sequence numbers across repeated wraps and reports whether unsigned atomics are lock-free. Compare adjacent cursors with separated cache lines. A stress run cannot prove the memory ordering correct.",
    quiz: [
      q(
        "gap",
        "With four slots, head = 2 and tail = 1, can the producer push?",
        [
          "Yes, three slots are free",
          "No, advancing tail would equal head",
          "Yes, head is larger",
          "Only if the value is zero",
        ],
        1,
        "The unread slots are 2, 3 and 0. Slot 1 is the reserved gap.",
      ),
      q(
        "publish",
        "In an SPSC ring where the consumer advances head, which publication lets the producer reuse a slot after a read?",
        [
          "The producer's own relaxed tail load",
          "A relaxed payload write",
          "The consumer releases head and the producer acquires it",
          "A compiler hint",
        ],
        2,
        "This edge orders the old read before the producer's next write to the slot.",
      ),
      q(
        "writers",
        "What can go wrong if two producers both load the same tail index, write a slot and then publish the new tail with a store?",
        [
          "They can select and write the same slot",
          "The buffer becomes unbounded",
          "All indices become sequentially consistent",
          "All loads start throwing",
        ],
        0,
        "A shared write cursor needs a distinct reservation protocol for multiple producers.",
      ),
    ],
    drill: {
      title: "Publish and reclaim queue slots",
      task: "Implement non-blocking push and pop for one producer and one consumer. Use three usable slots, preserve FIFO order and leave out unchanged on empty. Use acquire on the peer cursor and release for publication. Browser checks cover queue behavior only.",
      starter: `${queue}
        return false;
    }

    bool pop(int& out) {
        return false;
    }
};`,
      solution: `${queue}
        const unsigned t = tail.load(std::memory_order_relaxed);
        const unsigned next = (t + 1) % 4;
        if (next == head.load(std::memory_order_acquire)) {
            return false;
        }

        slots[t] = value;
        tail.store(next, std::memory_order_release);
        return true;
    }

    bool pop(int& out) {
        const unsigned h = head.load(std::memory_order_relaxed);
        if (h == tail.load(std::memory_order_acquire)) {
            return false;
        }

        out = slots[h];
        head.store((h + 1) % 4, std::memory_order_release);
        return true;
    }
};`,
      hint: "Check the peer cursor before touching the payload. Publish your own cursor after the payload operation.",
      setup: `    Queue q;
    int out = -1;
    auto cycles = [&] {
        for (int i = 0; i < 128; ++i) {
            if (!q.push(i) || !q.pop(out) || out != i) return false;
        }
        return true;
    };`,
      checks: [
        ["Empty preserves output", "!q.pop(out) && out == -1"],
        ["Reserved gap", "q.push(7) && q.push(8) && q.push(9) && !q.push(10)"],
        ["Reclaim first slot", "q.pop(out) && out == 7 && q.push(10)"],
        [
          "Order after wrap",
          "q.pop(out) && out == 8 && q.pop(out) && out == 9 && q.pop(out) && out == 10 && !q.pop(out)",
        ],
        ["Many wraparounds", "cycles()"],
      ],
    },
  },
];
