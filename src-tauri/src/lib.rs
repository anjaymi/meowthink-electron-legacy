#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_http::init())
    .plugin(tauri_plugin_fs::init())
    .invoke_handler(tauri::generate_handler![
      shutdown_app, 
      minimize_window, 
      maximize_window, 
      close_window,
    ])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}

// Force quit app - terminate process directly to avoid white screen
#[tauri::command]
fn shutdown_app() {
    std::process::exit(0);
}

// Minimize window
#[tauri::command]
fn minimize_window(window: tauri::Window) {
    let _ = window.minimize();
}

// Maximize/restore window
#[tauri::command]
fn maximize_window(window: tauri::Window) {
    if window.is_maximized().unwrap_or(false) {
        let _ = window.unmaximize();
    } else {
        let _ = window.maximize();
    }
}

// Close window - destroy directly without waiting
#[tauri::command]
fn close_window(window: tauri::Window) {
    let _ = window.destroy();
}
