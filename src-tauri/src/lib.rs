use khala_core::state::Ctx;
use khala_core::{AppResult, GreetArgs, GreetOut, HistoryOut, InfoArgs, InfoOut, ResetArgs};
use std::sync::Mutex;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager, State, Window, WindowEvent};

#[tauri::command]
async fn greet(state: tauri::State<'_, Ctx>, args: GreetArgs) -> AppResult<GreetOut> {
    khala_core::greet(&state, args)
}

#[tauri::command]
async fn reset(state: tauri::State<'_, Ctx>, args: ResetArgs) -> AppResult<HistoryOut> {
    khala_core::reset(&state, args)
}

#[tauri::command]
async fn info(state: tauri::State<'_, Ctx>, args: InfoArgs) -> AppResult<InfoOut> {
    khala_core::app_info(&state, args)
}

#[tauri::command]
fn exit_app(app: AppHandle) {
    app.exit(0);
}

#[derive(Clone, Copy, Default, PartialEq)]
enum CloseAction {
    #[default]
    HideToTray,
    Exit,
}

#[derive(Default)]
struct CloseSetting(Mutex<CloseAction>);

#[tauri::command]
fn set_close_action(state: State<'_, CloseSetting>, exit_on_close: bool) {
    *state.0.lock().expect("close setting lock") = if exit_on_close {
        CloseAction::Exit
    } else {
        CloseAction::HideToTray
    };
}

fn raise_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
}

fn request_confirmed_exit(app: &AppHandle) {
    raise_main_window(app);
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.emit("exit-confirm-request", ());
    }
}

fn intercept_main_close(window: &Window, event: &WindowEvent) {
    if let WindowEvent::CloseRequested { api, .. } = event {
        if window.label() == "main" {
            let app = window.app_handle();
            let exit = *app
                .state::<CloseSetting>()
                .0
                .lock()
                .expect("close setting lock")
                == CloseAction::Exit;
            if exit {
                app.exit(0);
                return;
            }
            api.prevent_close();
            let _ = window.hide();
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(Ctx::default())
        .manage(CloseSetting::default())
        .invoke_handler(tauri::generate_handler![greet, reset, info, exit_app, set_close_action])
        .on_window_event(intercept_main_close)
        .setup(|app| {
            let show_item = MenuItem::with_id(app, "show", "显示主窗口", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;
            TrayIconBuilder::new()
                .icon(app.default_window_icon().expect("app icon").clone())
                .tooltip("khala")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "show" => raise_main_window(app),
                    "quit" => request_confirmed_exit(app),
                    _ => {}
                })
                .build(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
