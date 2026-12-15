#!/bin/bash
# oshots.sh MODE: run tools/shot.mjs against the repo (oldomarchy only)
cd ~/hk/jftp4/repo/itchio-jam-for-the-planet-4
exec 9>/tmp/hk-jftp4.lock; flock 9
rm -rf ~/hk/jftp4/out; nice -n 19 timeout 300 ~/hk/node/bin/node tools/shot.mjs "$PWD" ~/hk/jftp4/out ${1:-basic}
