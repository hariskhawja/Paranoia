// Build on x86-64 with GCC. See the README for assembly and vectorization flags.
#include <cstddef>
#include <cstdint>
#include <limits>

using Word = std::uint32_t;

extern "C" Word offset(Word slot) {
    return 5u * slot + 12u;
}

extern "C" Word capped(Word value, Word limit) {
    return value < limit ? value : limit;
}

extern "C" Word saturating_add(Word a, Word b) {
    Word sum = a + b;
    return sum < a ? std::numeric_limits<Word>::max() : sum;
}

extern "C" void adjust(Word* values, std::size_t count, Word amount) {
    for (std::size_t i = 0; i < count; ++i) {
        values[i] += amount;
    }
}

#if defined(__SSE2__)
#include <emmintrin.h>

extern "C" void adjust_sse2(Word* values, std::size_t count, Word amount) {
    std::size_t i = 0;
    const __m128i delta = _mm_set1_epi32(static_cast<int>(amount));
    for (; count - i >= 4; i += 4) {
        auto* address = reinterpret_cast<__m128i*>(values + i);
        __m128i block = _mm_loadu_si128(address);
        _mm_storeu_si128(address, _mm_add_epi32(block, delta));
    }
    for (; i < count; ++i) {
        values[i] += amount;
    }
}
#endif

#ifdef CHECK_KERNELS
#include <array>
#include <cassert>

int main() {
    constexpr auto max = std::numeric_limits<Word>::max();
    assert(offset(7) == 47);
    assert(capped(max, 5) == 5);
    assert(saturating_add(max, 1) == max);
    assert(saturating_add(5, 7) == 12);

    for (std::size_t count = 0; count <= 30; ++count) {
        std::array<Word, 32> input{};
        for (Word i = 0; i < input.size(); ++i) {
            input[i] = max - i;
        }
        auto expected = input;
        adjust(expected.data() + 1, count, 7);
        for (std::size_t i = 0; i < input.size(); ++i) {
            const Word delta = (i > 0 && i <= count) ? 7 : 0;
            assert(expected[i] == input[i] + delta);
        }
#if defined(__SSE2__)
        adjust_sse2(input.data() + 1, count, 7);
        assert(input == expected);
#endif
    }
}
#endif

