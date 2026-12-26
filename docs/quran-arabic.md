# Quran Arabic

The lesson starts with a short passage. A learner can listen without interruption or follow a phrase into a new setting. The first comparison uses the shared opening of [Al-Falaq 113:1](https://quran.com/113/1) and [An-Nās 114:1](https://quran.com/114/1). The ending changes from daybreak to humankind. The same verb for seeking refuge returns in the [evening supplication](https://opendua.org/dua/morning-and-evening-23).

## Learning design

| Evidence | Implementation | Limit |
| --- | --- | --- |
| [Contextual diversity in word learning, Applied Psycholinguistics](https://doi.org/10.1017/S0142716426100691) | Five manually linked phrases. Keep the first passage fixed and change the second. Each side has its own source, text and play button. | Research on general vocabulary learning motivates a test. Retention on these recordings has not been measured. |
| [Quran-MD](https://arxiv.org/abs/2601.17880) and [quran-align](https://github.com/cpfair/quran-align) | Separate the text, verse identity, human recording and timing. Play the full verse window with the Web Audio clock. Highlight an exact phrase for comparison without altering diacritics. | Each timing belongs to this recording only. No imported model, word-level alignment or voice grading. |
| [DAS3H](https://arxiv.org/abs/1905.06873) and [Duolingo's half-life regression](https://github.com/duolingo/halflife-regression) | Give listening and unaided recall separate histories, keyed by phrase and skill. The contrast between “daybreak” and “humankind” has its own listening history. An early retry leaves the current schedule intact. | These studies inform the representation of skills. We have not fitted a model on learner data. |
| [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | Run the bundled scheduler locally. A completed listening choice or a deliberate self-assessment records Good or Again. Review the oldest due card first. Change the comparison passage on later reviews when possible. | Only the listening choice has an objective answer. Playback, skipping and bookmarking do not count as learning results. |

## Edition and sources

- [OpenDua audio v0.0.3](https://opendua.org/licence/audio) and [OpenDua data v0.0.5](https://opendua.org/licence/data). Recitation by Muhammad Jumah for OpenDua. The player credits and catalogue retain attribution, links to each entry and [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The artwork, timings and short study prompts were added here. The prompts are memory aids. For a full reading, open the linked sources.
- OD-099 contains surahs 112–114 in one take. Three openings are separate from the 15 numbered verses. [Bedtime context](https://sunnah.com/bukhari:5017). Daily supplications OD-001, 017, 097, 121, 139, 180 and 193 have separate labels and are replayed in full. In OD-001 one phrase is repeated in performance and printed once.
- All three animated backgrounds are original, with no soundtrack. Their posters remain visible when reduced motion is active. The [Noto Naskh Arabic font](../assets/fonts/naskh-LICENSE.txt) is served locally.

## Reproduce

Open [the first comparison](https://tiktalk.ac/quran.html?clip=113&verse=1) and play both lines. Cycle to a daily supplication. Complete an exercise and reload the review tab. Use the bedtime button to test continuity at 20.61 and 50.94 seconds. Run `node --test tests/*.test.cjs` from the site root for catalogue, clock, linked phrase, scheduling and navigation checks. Test actual device output separately.

The local key `tiktalk.quran.v1` holds saved IDs, the last selected clip and review cards. An answered language exercise may contribute to the shared daily goal. No religious merit is assigned. A useful future study would ask whether learners can identify a phrase in a previously unheard recording one week later. Track first attempts and participation separately.
