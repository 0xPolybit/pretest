mod judge;
mod languages;
mod net;
mod process;
mod store;
mod update;

use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;
use tauri_plugin_window_state::{AppHandleExt, StateFlags};

const WINDOW_STATE: StateFlags =
    StateFlags::SIZE.union(StateFlags::POSITION).union(StateFlags::MAXIMIZED);

/// Errors cross to the webview as text meant for the user.
type Res<T> = Result<T, String>;

fn text(error: impl std::fmt::Display) -> String {
    error.to_string()
}

/// Asks where to save, so the webview never chooses a path. Returns false when cancelled.
#[tauri::command(async)]
fn export_file(app: AppHandle, name: String, content: String) -> Res<bool> {
    let Some(path) = app.dialog().file().set_file_name(name).blocking_save_file() else {
        return Ok(false);
    };
    std::fs::write(path.into_path().map_err(text)?, content).map_err(text)?;
    Ok(true)
}

#[tauri::command]
fn open_logs(app: AppHandle) -> Res<()> {
    let dir = app.path().app_log_dir().map_err(text)?;
    app.opener().open_path(dir.to_string_lossy(), None::<&str>).map_err(text)
}

pub fn run() {
    tauri::Builder::default()
        // Must come first: a second launch hands its pretest:// link to this one and exits.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_log::Builder::new().level(log::LevelFilter::Info).build())
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        // The webview shows the window once the theme is applied, so visibility is not restored.
        .plugin(tauri_plugin_window_state::Builder::new().with_state_flags(WINDOW_STATE).build())
        .on_window_event(|window, event| {
            // Persist while the native window still exists, even if the app stays open.
            if matches!(event, tauri::WindowEvent::CloseRequested { .. }) {
                if let Err(error) = window.app_handle().save_window_state(WINDOW_STATE) {
                    log::warn!("Could not save window state: {error}");
                }
            }
        })
        .setup(|app| {
            app.manage(store::Store(app.path().app_data_dir()?));
            app.manage(net::client()?);
            app.manage(judge::CurrentRun::default());
            app.manage(update::InstallState::default());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            export_file,
            open_logs,
            update::can_install_update,
            update::check_update,
            update::install_update,
            judge::run,
            judge::stop,
            languages::toolchain,
            languages::configure_tool,
            net::fetch_json,
            net::fetch_problem,
            net::fetch_contest,
            net::fetch_submission,
            net::fetch_registrants,
            store::clear_cache,
            store::list_snapshots,
            store::load_workspace,
            store::save_workspace,
            store::load_source,
            store::load_tests,
            store::read_snapshot,
            store::save_source,
            store::save_tests,
            store::take_snapshot,
        ])
        .run(tauri::generate_context!())
        .expect("failed to start Pretest");
}
