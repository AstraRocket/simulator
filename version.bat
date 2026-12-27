cd web
if "%~1"=="" (
  call npm run build:inc
) else (
  call npx library-cli --updateversion %* --silent && call npx prettier --write --log-level warn package.json
)
cd ..