#!/usr/bin/env bash
# Çıktı maskeleme: makineye / oturuma özel yollar ve sınama e-postaları gizlenir (stdin → stdout).
sed -E -e 's#/tmp/claude-[^ "]*/scratchpad/raf#<DEPO>#g' -e 's#/tmp/claude-[^ "]*#<GECICI>#g' -e 's#/home/[A-Za-z0-9_.-]+#<EV>#g' \
       -e 's#[A-Za-z0-9._-]+@atolye\.local#<kullanici>@<yerel>#g' -e 's#\x1b\[[0-9;]*m##g'
