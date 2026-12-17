# Relax and keep learning

[Start a round](https://tiktalk.ac/learn.html?play=round&lang=en#A010) or [watch the 11-second example](https://tiktalk.ac/learn.html?lang=en#A010).

## How a round works

1. In Watch, choose 0.5× to 1.5× playback. Rewind three seconds or mark two points to repeat an excerpt. Save one range per clip in this browser. The library can show just clips with saved loops. Reopening a clip waits for the learner to select the saved range.
2. Play a round. A separate recording reads an editorial example. Listen again, slow the voice down, place word tiles or type the English you hear. A check preserves the correct prefix and a hint can reveal one word. Watch clip keeps an unfinished sentence in memory until another round starts.
3. Use the expression in a new situation. A hint can bring back the example. After a correct answer, a numbered illustrated postcard joins the album. Each clip earns one permanent slot in the local album. The six pictures come from the existing course illustrations.
4. The next round prioritizes due practice, then new expressions in recommendation order, then the least recently played card. A hint, revealed sentence or mistake asks for another look within ten minutes. Independent answers use the existing 1, 2, 4 and 7 day intervals. A correct answer counts once per expression. A postcard records completion, not independent mastery.
5. Six editorial pairs invite the learner to switch languages. Each linked Mandarin lesson offers the return trip. These are related activities, not line-by-line translations.

The player keeps working if storage is denied, but the browser cannot retain progress then. No accounts, new analytics calls or microphone access are necessary. To try another interface language, use the selector or pass lang=zh or lang=ar. Local recordings are [documented here](listening.md).

## Design references

- [asbplayer](https://github.com/asbplayer/asbplayer) inspired replay around a difficult expression. The tiktalk player uses manual boundaries because the clips have no verified timed transcript.
- [LiTy](https://github.com/voidism/LiTy) inspired dictation with feedback at the first mismatch. The word bank offers an easier path through the same example.
- [Duolingo half-life regression](https://github.com/duolingo/halflife-regression) and [Optimizing Human Learning](https://arxiv.org/abs/1712.01856) informed the distinction between recall with help and independent recall. The interval cap here is an editorial rule. It has not been fitted to learner histories.
- [When Gamification Spoils Your Learning](https://arxiv.org/abs/2203.16175) describes learners becoming distracted by game mechanics. The design keeps the reward tied to a sentence that learners can revisit. There are no lost hearts, league tables or expiring postcards.

These are design influences, with no reuse of third-party game art or scoring code. Existing FSRS scheduling for the separate vocabulary deck is unchanged.
