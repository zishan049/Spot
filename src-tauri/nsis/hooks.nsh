; ─────────────────────────────────────────────
; Spot – NSIS installer hooks
; ─────────────────────────────────────────────
; Referenced from tauri.conf.json -> bundle.windows.nsis.installerHooks.
; Ensures Spot's own installerIcon wraps setup cleanly and silent updater
; upgrades ($UpdateMode = 1) preserve your local SQLite library & cache.

!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $DeleteAppDataCheckboxState = 1
  ${AndIf} $UpdateMode <> 1
    SetShellVarContext current
    RMDir /r "$APPDATA\com.spot.desktop"
    RMDir /r "$LOCALAPPDATA\com.spot.desktop"

    ; Clean up portable install-folder storage directories
    RMDir /r "$INSTDIR\data"
    RMDir /r "$INSTDIR\db"
    RMDir /r "$INSTDIR\cache"
    RMDir /r "$INSTDIR\models"

    RMDir "$INSTDIR"
  ${EndIf}
!macroend
