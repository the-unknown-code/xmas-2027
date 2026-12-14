#!/bin/bash
# normalise voice clips to the same loudness (-18 LUFS, true peak -1.5) as 96 kb/s mono mp3, in place
# usage: norm-hints.sh file.mp3 [...]
T=-18; P=-1.5
for f in "$@"; do
  j=$(ffmpeg -hide_banner -nostats -i "$f" -af loudnorm=I=$T:TP=$P:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
  g() { echo "$j" | grep "\"$1\"" | sed 's/.*: "\(.*\)".*/\1/'; }
  ffmpeg -hide_banner -loglevel error -y -i "$f" -af "loudnorm=I=$T:TP=$P:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true" -ar 44100 -ac 1 -c:a libmp3lame -b:a 96k "/tmp/n_$(basename "$f")" && cat "/tmp/n_$(basename "$f")" > "$f"
done
