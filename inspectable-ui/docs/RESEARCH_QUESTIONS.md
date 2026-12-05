# Research and capture

## Exploratory task

Open Compare, select a source and a representation, then **Start trial**. Enter the zero-based index of the first critical event or −1. **Check** compares with the recording and reports elapsed monotonic time. Changing the source or condition resets the trial. Nothing is stored or transmitted. Full-run previews, prior exposure, optional help and self-selection can bias the result. This is a demonstration, not a controlled study.

## Proposed comparisons

1. Does an aligned time plot improve detection of a missed deadline relative to raw records? Counterbalance order and include no-miss cases. Measure accuracy and time to the first correct identification.
2. Does linking job history help distinguish a preemption from a mutex wait? Ask for the prior job state and the causal evidence separately. Score against the trace and accept unknown where no link exists.
3. Does audio support detection at 2, 8 and 16 events/s? Hold the input trace fixed. Record recognition, suppressed voices, false positives, time and self-rated workload. Compare contour, level and silent conditions.
4. Can users distinguish uncertainty from failure near contact? Contrast a zero-gap inconclusive assembly check with an overlapping case. Measure verdict and tolerance comprehension.

Use distinct matched traces, counterbalanced modalities and an accessible fallback. Pre-register exclusions and obtain consent before collecting participant data. No user study or cognitive benefit is reported.

## Reproducible presentation sequences

- `#time` opens at B#1's miss. Select Previous for job, step through tick 7, switch to EDF and zoom 4×.
- `#contention` compares both protocols at the same model time. Select inherit and inspect donation. Switch to Two locks and compare the last record for each order.
- `#space` opens a sampled intersection. Raise the offset to 11, then choose Assembly and compare cases 2 and 6.
- `#sound` starts silent. Choose Agent, enable sound and audition denial. For a timed sequence select the first event, 4 events/s, export WAV, and start forward playback.
- `#compare` keeps the selected index when switching representations. Use Present and optional fullscreen to hide page navigation.

Record at a fixed viewport with an external recorder. WAV uses an exact ordinal grid. Interactive playback can lag on busy devices. The optional capture command below uses a fixed composition and a common ordinal grid.

## Render a captioned visual sequence

The capture script needs Playwright Chromium and FFmpeg with libx264 and AAC. From the repository root, run the following with an unused output path.

```sh
node inspectable-ui/build.mjs
node inspectable-ui/capture.mjs dist/Perception-Lab-Contention.mp4
```

The portrait sequence uses the actual lab SVG and inspector at events 0–17 of each fixed-priority run. Assertions check both unlock and finish times before capture. English captions establish the question and contrast the two outcomes. Silent holds occupy additional half-second slots for reading. Tone onsets follow the same slot schedule. These cuts are editorial time. Each frame labels simulation time independently. The output has captions and event tones only. Fonts and encoding can vary by machine.
