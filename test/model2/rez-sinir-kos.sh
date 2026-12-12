#!/bin/bash
# REZ SINIR önce / sonra: aynı zincir, aynı 485 istemcisi; yalnız şablon farklı. Kullanım: rez-sinir-kos.sh <şablon> <çıktı> [senaryolar; varsayılan ANA,A1,A2,B2,IPT,GA1,GA2]
# Yollar bu oturumun çalışma dizinine göre (485 istemcisi w485 çalışma ağacında); başka makinede yolları uyarla.
export NODE_PATH=/home/user/atolye/node_modules:/tmp/claude-0/-home-user/6fb38da4-0d40-53c4-8348-d529c722ab74/scratchpad/node_modules PW_CHROMIUM=/opt/pw-browsers/chromium KOPRU_PG=/tmp/claude-0/-home-user/6fb38da4-0d40-53c4-8348-d529c722ab74/scratchpad/node_modules/pg
export ISTEMCI_DIZIN=/tmp/claude-0/-home-user/6fb38da4-0d40-53c4-8348-d529c722ab74/scratchpad/w485 EK_DOSYA=/tmp/claude-0/-home-user/6fb38da4-0d40-53c4-8348-d529c722ab74/scratchpad/w485/test/inceleme/h1-h2-483/ek-senaryolar.js
export ZINCIR_SABLON=$1 ZINCIR_FIKSTUR_HAZIR=1 ZINCIR_TUT=1
cd /tmp/claude-0/-home-user/6fb38da4-0d40-53c4-8348-d529c722ab74/scratchpad/w485 && timeout 7000 node test/inceleme/h1-h2-483/zincir-ek.js ${3:-ANA,A1,A2,B2,IPT,GA1,GA2} > $2 2>&1
echo "bitti $?" >> $2
