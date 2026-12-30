!macro NSIS_HOOK_POSTUNINSTALL
  MessageBox MB_YESNO|MB_ICONQUESTION "Do you want to remove all NOVO Launcher preferences, accounts, profiles, and Minecraft game files for a fresh install?$\r$\n(Java will not be removed.)" IDNO keep_prefs
    RMDir /r "$APPDATA\NOVOLauncher"
    RMDir /r "$APPDATA\.minecraft"
  keep_prefs:
!macroend
