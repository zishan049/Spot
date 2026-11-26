use crate::app_state::AppState;
use crate::errors::SpotError;
use crate::filesystem::identity::validate_authorized_path;
use crate::services::smart_sort_service::{
    build_smart_sort_plan, execute_smart_sort_plan, find_interrupted_operation,
    list_smart_sort_operations, recover_interrupted_operation, undo_smart_sort_operation,
    SmartSortOperationSummary, SmartSortPlan,
};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, State};

#[tauri::command]
pub fn plan_smart_sort(
    state: State<'_, AppState>,
    target_root: String,
    source_id: Option<String>,
) -> Result<SmartSortPlan, SpotError> {
    let existing_roots: Vec<PathBuf> = {
        let db = state.db.lock();
        db.list_library_sources()?
            .into_iter()
            .map(|s| PathBuf::from(s.path))
            .collect()
    };

    let validated = validate_authorized_path(
        Path::new(&target_root),
        &state.session_paths,
        &existing_roots,
        &state.data_dir,
    )?;

    let db = state.db.lock();
    build_smart_sort_plan(&db, &validated, source_id.as_deref())
}

#[tauri::command]
pub fn execute_smart_sort(
    app: AppHandle,
    state: State<'_, AppState>,
    plan: SmartSortPlan,
) -> Result<SmartSortOperationSummary, SpotError> {
    let existing_roots: Vec<PathBuf> = {
        let db = state.db.lock();
        db.list_library_sources()?
            .into_iter()
            .map(|s| PathBuf::from(s.path))
            .collect()
    };

    validate_authorized_path(
        Path::new(&plan.target_root),
        &state.session_paths,
        &existing_roots,
        &state.data_dir,
    )?;

    execute_smart_sort_plan(&state.db, &plan, Some(&app))
}

#[tauri::command]
pub fn list_smart_sort_history(
    state: State<'_, AppState>,
) -> Result<Vec<SmartSortOperationSummary>, SpotError> {
    let db = state.db.lock();
    list_smart_sort_operations(&db)
}

#[tauri::command]
pub fn get_interrupted_smart_sort(
    state: State<'_, AppState>,
) -> Result<Option<SmartSortOperationSummary>, SpotError> {
    let db = state.db.lock();
    find_interrupted_operation(&db)
}

#[tauri::command]
pub fn recover_smart_sort(
    app: AppHandle,
    state: State<'_, AppState>,
    operation_id: String,
    action: String,
) -> Result<SmartSortOperationSummary, SpotError> {
    recover_interrupted_operation(&state.db, &operation_id, &action, Some(&app))
}

#[tauri::command]
pub fn undo_smart_sort(
    app: AppHandle,
    state: State<'_, AppState>,
    operation_id: String,
) -> Result<SmartSortOperationSummary, SpotError> {
    undo_smart_sort_operation(&state.db, &operation_id, Some(&app))
}
