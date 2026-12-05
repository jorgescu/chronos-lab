# Sound of computation

Audio is opt-in. **Enable sound** creates and resumes a browser context. **Hear event** auditions the selected row. The transport plays order at a chosen rate in events per second. Seeking is silent. Changing a recording, leaving the page, hiding the tab, closing the host panel or muting releases the context. The signal display samples the mono sum after mixing and compression, magnified 20 times. It may include overlapping voices.

| Family | Example | Recipe | Contour and length |
|---|---|---|---|
| activity | CPU dispatch or tool call | Original pulse | 440 Hz, 62 ms |
| arrival | Release, unlock, enqueue | Bencho Wisp | 660 → 720 Hz, 38 ms |
| waiting | Block, preempt, retry | Bencho Hush | 330 → 247 Hz, 88 ms |
| alert | Miss, collision, failed check | Bencho Drift | 174 → 155 Hz, 250 ms |
| success | Completed job or verified pose | Original rise | 392 → 588 Hz, 185 ms |

`family` applies severity and type rules in order. The Level preset removes the glide. Transposition is ±12 semitones per family. Enqueue adds one semitone per occupied slot up to 12. Cavity scales the excursion by the error relative to the coarser mesh. The inspector lists final oscillator bounds, attack, duration, gain, cutoff and pan. Mute by type or family. Settings last for the current source.

A sine oscillator feeds a lowpass, linear gain envelope, stereo panner, dynamics compressor and analyser. Frequency is bounded to 80–1600 Hz. Peak gain per voice is capped at 0.034. A first-wins 85 ms gate coalesces dense arrivals, with at most three live voices. Suppression counts refer only to audio. Even a warning can be suppressed at high rates. The event log stays complete. Platform processing, volume and hardware vary.

The offline stereo renderer uses the same note graph, beginning at the current index, up to 64 forward events at 1–8 events/s. WAV uses 32 kHz signed PCM16 and a 320 ms tail. Event starts are scheduled at i/rate. Browser compression and hardware can add latency. A paused or slow live replay may differ from this fixed export grid.
