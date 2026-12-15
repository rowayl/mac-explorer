// Prevents an additional console window on Windows; harmless on macOS.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    win11_explorer_mac_lib::run();
}
