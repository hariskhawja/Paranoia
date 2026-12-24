// Build with g++ -std=c++20 -O3 native/layout.cpp -o layout
#include <algorithm>
#include <chrono>
#include <cstdint>
#include <iostream>
#include <vector>

struct Original {
    char side;
    std::uint32_t price;
    char venue;
};

struct Compact {
    std::uint32_t price;
    char side;
    char venue;
};

using Clock = std::chrono::steady_clock;

template<class Tick>
std::vector<Tick> make_ticks(std::size_t count) {
    std::vector<Tick> ticks(count);
    for (std::size_t i = 0; i < count; ++i) {
        ticks[i].price = (i * 37) % 10000;
        ticks[i].side = i % 2 ? 'B' : 'A';
        ticks[i].venue = 'X';
    }
    return ticks;
}

struct Samples {
    std::vector<double> elapsed;
    std::uint64_t checksum = 0;

    template<class Tick>
    void measure(const std::vector<Tick>& ticks) {
        std::uint64_t sum = 0;
        auto start = Clock::now();
        for (const auto& tick : ticks) {
            sum += tick.price;
        }
        auto duration = Clock::now() - start;
        elapsed.push_back(std::chrono::duration<double, std::micro>(duration).count());
        checksum += sum;
    }

    void report(const char* label) {
        std::sort(elapsed.begin(), elapsed.end());
        auto n = elapsed.size();
        std::cout << label << " (microseconds per full scan)"
                  << " p50=" << elapsed[(n - 1) / 2]
                  << " p99=" << elapsed[n - n / 100 - 1]
                  << " checksum=" << checksum << '\n';
    }
};

int main() {
    constexpr std::size_t count = 1 << 20;
    auto original = make_ticks<Original>(count);
    auto compact = make_ticks<Compact>(count);
    std::cout << "Bytes per record: " << sizeof(Original)
              << " vs " << sizeof(Compact) << '\n';

    Samples baseline, candidate;
    for (int i = 0; i < 510; ++i) {
        if (i == 10) {
            baseline.elapsed.clear();
            candidate.elapsed.clear();
        }
        // Alternate order so neither layout always goes first.
        if (i % 2 == 0) {
            baseline.measure(original);
            candidate.measure(compact);
        } else {
            candidate.measure(compact);
            baseline.measure(original);
        }
    }
    baseline.report("Original");
    candidate.report("Compact");
    return baseline.checksum != candidate.checksum;
}
