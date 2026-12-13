@echo off
setlocal
pushd "%~dp0" || exit /b 1
if not exist "node_modules\.bin\tsc.cmd" (
  echo Run npm ci in this folder to install the pinned build tools.
  popd
  exit /b 1
)
call npm.cmd run build
if errorlevel 1 (
  popd
  exit /b 1
)
node scripts\serve.mjs %*
set "SIDE_CONTRACT_EXIT=%errorlevel%"
popd
exit /b %SIDE_CONTRACT_EXIT%
