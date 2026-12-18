#!/bin/sh
# Mix the voiced film with the music bed: music about 14 dB under the voice, ducked while the voice speaks.
# Usage: sh mix.sh VOICED.mp4 MUSIC.wav OUT.mp4
ffmpeg -v error -y -i "$1" -i "$2" -filter_complex "[1:a]volume=0.14,aformat=channel_layouts=stereo[m];[0:a]aformat=channel_layouts=stereo,asplit=2[v1][v2];[m][v1]sidechaincompress=threshold=0.02:ratio=6:attack=40:release=500[ducked];[ducked][v2]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-16:TP=-1.6:LRA=11[out]" -map 0:v -map "[out]" -c:v copy -c:a aac -b:a 192k -movflags +faststart "$3"
