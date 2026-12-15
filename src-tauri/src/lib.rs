mod commands;
mod models;
mod native_drag;
mod state;

use state::AppState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            commands::list_directory,
            commands::get_file_info,
            commands::get_home_dir,
            commands::path_exists,
            commands::recursive_stat,
            commands::get_drives,
            commands::get_volumes,
            commands::check_conflicts,
            commands::transfer_items,
            commands::pause_transfer,
            commands::cancel_transfer,
            commands::create_item,
            commands::rename_item,
            commands::set_hidden,
            commands::set_readonly,
            commands::open_path,
            commands::reveal_in_finder,
            commands::open_terminal,
            commands::open_with_app,
            commands::share_files,
            commands::empty_trash,
            commands::eject_volume,
            commands::read_text_preview,
            commands::get_thumbnail,
            commands::compress_zip,
            commands::watch_directory,
            commands::unwatch_directory,
            commands::create_new_window,
            commands::list_open_with_apps,
            commands::trash_paths,
            commands::restore_from_trash,
            commands::duplicate_item,
            native_drag::begin_native_drag,
            commands::load_settings,
            commands::save_settings,
            commands::search_files
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
