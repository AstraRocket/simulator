#!/bin/bash

cd web
if [ $# -eq 0 ]; then
  npm run build:inc
else
  npx library-cli --updateversion "$@" --silent && npx prettier --write --log-level warn package.json
fi
cd ..
