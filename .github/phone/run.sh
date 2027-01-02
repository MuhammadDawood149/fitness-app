mkdir -p out
adb install app.apk
adb shell settings put global hide_error_dialogs 1
sleep 45 # let the new phone settle
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS
adb shell input keyevent KEYCODE_HOME
adb shell settings put secure show_ime_with_hard_keyboard 1
adb logcat -c
export MAESTRO_CLI_NO_ANALYTICS=1
for f in .github/phone/flows/*.yaml; do
  n=$(basename $f .yaml)
  [ $n = 5-large ] && adb shell settings put system font_scale 1.3
  [ $n = 6-phone-in-urdu ] && adb shell settings put system font_scale 1.0 && adb shell pm clear com.easyfitapp.mobile && adb shell cmd locale set-app-locales com.easyfitapp.mobile --locales ur-PK && adb shell cmd locale get-app-locales com.easyfitapp.mobile
  maestro test --test-output-dir out/$n $f > out/$n.txt 2>&1; echo "$n: exit $?"
  tail -15 out/$n.txt
  adb exec-out screencap -p > out/$n-end.png
done
adb logcat -d > out/log.txt
grep -E "FATAL|E AndroidRuntime|E ReactNativeJS|Fatal signal" out/log.txt | cut -c1-300 | head -40
true
