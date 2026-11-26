#!/bin/sh
# Builds ../index.html from the three parts.
cd "$(dirname "$0")" && cat part1.html part2.js part3.js > ../index.html
