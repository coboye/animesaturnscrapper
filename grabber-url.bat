ECHO OFF
ECHO animesaturn link grabber
ECHO source %~1
set /P NATIVE=Enable native mode? (y/N): 
set NATIVEFLAG=
if /I "%NATIVE%"=="y" set NATIVEFLAG=--native

CALL npm start -- "%~1" %NATIVEFLAG%
pause
exit