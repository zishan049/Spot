use crate::domain::lyrics::{TranscriberModelId, TranscriberModelInfo, TranscriberStatus};
use std::fs::{self, File};
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};
use std::time::Duration;
use zip::ZipArchive;

const WHISPER_RELEASES_API: &str =
    "https://api.github.com/repos/ggml-org/whisper.cpp/releases?per_page=25";
const SCOOP_WHISPER_MANIFEST: &str =
    "https://raw.githubusercontent.com/ScoopInstaller/Main/master/bucket/whisper-cpp.json";

const WIN_X64_FALLBACK_URLS: &[&str] = &[
    "https://github.com/ggml-org/whisper.cpp/releases/download/v1.8.4/whisper-bin-x64.zip",
    "https://github.com/ggml-org/whisper.cpp/releases/download/v1.8.3/whisper-bin-x64.zip",
    "https://github.com/ggml-org/whisper.cpp/releases/download/v1.8.2/whisper-bin-x64.zip",
    "https://github.com/ggml-org/whisper.cpp/releases/download/v1.7.6/whisper-bin-x64.zip",
    "https://github.com/ggml-org/whisper.cpp/releases/download/v1.7.5/whisper-bin-x64.zip",
    "https://github.com/ggml-org/whisper.cpp/releases/download/v1.7.3/whisper-bin-x64.zip",
];

const WIN_X86_FALLBACK_URLS: &[&str] = &[
    "https://github.com/ggml-org/whisper.cpp/releases/download/v1.8.3/whisper-bin-Win32.zip",
    "https://github.com/ggml-org/whisper.cpp/releases/download/v1.8.2/whisper-bin-Win32.zip",
    "https://github.com/ggml-org/whisper.cpp/releases/download/v1.7.6/whisper-bin-Win32.zip",
];

pub struct ModelSpec {
    pub id: TranscriberModelId,
    pub filename: &'static str,
    pub label: &'static str,
    pub description: &'static str,
    pub approx_size_mb: u32,
    pub approx_ram_mb: u32,
    pub url: &'static str,
}

pub const MODEL_SPECS: &[ModelSpec] = &[
    ModelSpec {
        id: TranscriberModelId::TinyQ5_1,
        filename: "ggml-tiny-q5_1.bin",
        label: "Fast Light",
        description: "99 languages • Lightest option (~31 MB). Best for older or low-memory PCs.",
        approx_size_mb: 31,
        approx_ram_mb: 130,
        url: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny-q5_1.bin",
    },
    ModelSpec {
        id: TranscriberModelId::BaseQ5_1,
        filename: "ggml-base-q5_1.bin",
        label: "Balanced",
        description: "99 languages • Quick and clear lyrics (~59 MB) for everyday listening.",
        approx_size_mb: 59,
        approx_ram_mb: 230,
        url: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin",
    },
    ModelSpec {
        id: TranscriberModelId::SmallQ5_1,
        filename: "ggml-small-q5_1.bin",
        label: "High Quality",
        description: "99 languages • Clear, accurate lyrics for vocals and singing (~190 MB).",
        approx_size_mb: 190,
        approx_ram_mb: 520,
        url: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin",
    },
    ModelSpec {
        id: TranscriberModelId::MediumQ5_0,
        filename: "ggml-medium-q5_0.bin",
        label: "Studio",
        description: "99 languages • Rich detail for dense songs and accents (~539 MB).",
        approx_size_mb: 539,
        approx_ram_mb: 1200,
        url: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-medium-q5_0.bin",
    },
    ModelSpec {
        id: TranscriberModelId::LargeV3TurboQ5_0,
        filename: "ggml-large-v3-turbo-q5_0.bin",
        label: "Best Quality",
        description: "99 languages • Most accurate lyrics across 99 languages (~574 MB).",
        approx_size_mb: 574,
        approx_ram_mb: 1400,
        url: "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo-q5_0.bin",
    },
];

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum GpuBackend {
    Cuda,
    Vulkan,
    Cpu,
}

impl GpuBackend {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Cuda => "cuda",
            Self::Vulkan => "vulkan",
            Self::Cpu => "cpu",
        }
    }
}

#[derive(Debug, Clone)]
pub struct GpuCapability {
    pub backend: GpuBackend,
    pub gpu_name: Option<String>,
    pub vram_mb: Option<u64>,
}

#[derive(Debug, Clone)]
pub struct HardwareProfile {
    pub total_ram_mb: u64,
    pub available_ram_mb: u64,
    pub cpu_cores: u32,
    pub gpu: GpuCapability,
    pub recommended_model: TranscriberModelId,
    pub note: String,
}

pub fn detect_hardware_profile() -> HardwareProfile {
    let cpu_cores = std::thread::available_parallelism()
        .map(|n| n.get() as u32)
        .unwrap_or(2);
    let (total_ram_mb, available_ram_mb) = query_system_memory_mb();
    let gpu = detect_gpu_capability();
    let (recommended_model, note) =
        select_recommended_model(total_ram_mb, available_ram_mb, cpu_cores, &gpu);

    HardwareProfile {
        total_ram_mb,
        available_ram_mb,
        cpu_cores,
        gpu,
        recommended_model,
        note,
    }
}

pub fn select_recommended_model(
    total_ram_mb: u64,
    available_ram_mb: u64,
    cpu_cores: u32,
    gpu: &GpuCapability,
) -> (TranscriberModelId, String) {
    let low_total_ram = total_ram_mb > 0 && total_ram_mb < 5_632;
    let low_free_ram = available_ram_mb > 0 && available_ram_mb < 1_536;
    let low_cpu_no_gpu = cpu_cores <= 2 && gpu.backend == GpuBackend::Cpu;

    let gpu_label = match (&gpu.gpu_name, gpu.backend) {
        (Some(name), GpuBackend::Cuda) | (Some(name), GpuBackend::Vulkan) => {
            format!("Graphics card ready ({})", name)
        }
        _ => "Processor mode".to_string(),
    };

    if total_ram_mb == 0 || low_total_ram || low_free_ram || low_cpu_no_gpu {
        let reason = if low_total_ram {
            format!(
                "{} • {:.1} GB memory: picked Fast Light (~31 MB) automatically.",
                gpu_label,
                total_ram_mb as f64 / 1024.0
            )
        } else if low_free_ram {
            format!(
                "{} • low free memory: picked Fast Light (~31 MB) automatically.",
                gpu_label
            )
        } else if low_cpu_no_gpu {
            format!(
                "{}: picked Fast Light (~31 MB) automatically.",
                gpu_label
            )
        } else {
            format!("{} • picked Fast Light (~31 MB) automatically.", gpu_label)
        };
        return (TranscriberModelId::TinyQ5_1, reason);
    }

    if gpu.backend != GpuBackend::Cpu {
        let vram_mb = gpu.vram_mb.unwrap_or(0);
        let free_ok_large = available_ram_mb == 0 || available_ram_mb >= 2_500;
        let free_ok_medium = available_ram_mb == 0 || available_ram_mb >= 2_000;

        if vram_mb >= 5_800 && total_ram_mb >= 15_360 && free_ok_large {
            return (
                TranscriberModelId::LargeV3TurboQ5_0,
                format!(
                    "{} • {:.1} GB memory: picked Best Quality (~574 MB) automatically.",
                    gpu_label,
                    total_ram_mb as f64 / 1024.0
                ),
            );
        }
        if vram_mb >= 3_800 && total_ram_mb >= 11_264 && free_ok_medium {
            return (
                TranscriberModelId::MediumQ5_0,
                format!(
                    "{} • {:.1} GB memory: picked Studio (~539 MB) automatically.",
                    gpu_label,
                    total_ram_mb as f64 / 1024.0
                ),
            );
        }
        if vram_mb >= 1_900 && total_ram_mb >= 7_680 {
            return (
                TranscriberModelId::SmallQ5_1,
                format!(
                    "{} • {:.1} GB memory: picked High Quality (~190 MB) automatically.",
                    gpu_label,
                    total_ram_mb as f64 / 1024.0
                ),
            );
        }
    }

    (
        TranscriberModelId::BaseQ5_1,
        format!(
            "{} • {:.1} GB memory: picked Balanced (~59 MB) automatically.",
            gpu_label,
            total_ram_mb as f64 / 1024.0
        ),
    )
}

#[cfg(target_os = "windows")]
fn detect_gpus_via_dxgi() -> Vec<(u32, String, u64)> {
    use std::ffi::c_void;

    #[repr(C)]
    struct Guid {
        data1: u32,
        data2: u16,
        data3: u16,
        data4: [u8; 8],
    }

    #[repr(C)]
    struct Luid {
        low_part: u32,
        high_part: i32,
    }

    #[repr(C)]
    struct DxgiAdapterDesc1 {
        description: [u16; 128],
        vendor_id: u32,
        device_id: u32,
        sub_sys_id: u32,
        revision: u32,
        dedicated_video_memory: usize,
        dedicated_system_memory: usize,
        shared_system_memory: usize,
        adapter_luid: Luid,
        flags: u32,
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn LoadLibraryA(lp_lib_file_name: *const u8) -> *mut c_void;
        fn GetProcAddress(h_module: *mut c_void, lp_proc_name: *const u8) -> *const c_void;
        fn FreeLibrary(h_lib_module: *mut c_void) -> i32;
    }

    type CreateDxgiFactory1Fn =
        unsafe extern "system" fn(riid: *const Guid, pp_factory: *mut *mut c_void) -> i32;
    type ComReleaseFn = unsafe extern "system" fn(this: *mut c_void) -> u32;
    type EnumAdapters1Fn =
        unsafe extern "system" fn(this: *mut c_void, adapter: u32, pp_adapter: *mut *mut c_void) -> i32;
    type GetDesc1Fn =
        unsafe extern "system" fn(this: *mut c_void, p_desc: *mut DxgiAdapterDesc1) -> i32;

    const DXGI_ADAPTER_FLAG_SOFTWARE: u32 = 2;
    let iid_factory1 = Guid {
        data1: 0x770aae78,
        data2: 0xf26f,
        data3: 0x4dba,
        data4: [0xa8, 0x29, 0x25, 0x3c, 0x83, 0xd1, 0xb3, 0x87],
    };

    let h_dxgi = unsafe { LoadLibraryA(b"dxgi.dll\0".as_ptr()) };
    if h_dxgi.is_null() {
        return Vec::new();
    }

    let proc = unsafe { GetProcAddress(h_dxgi, b"CreateDXGIFactory1\0".as_ptr()) };
    if proc.is_null() {
        unsafe {
            FreeLibrary(h_dxgi);
        }
        return Vec::new();
    }

    let create_factory: CreateDxgiFactory1Fn = unsafe { std::mem::transmute(proc) };
    let mut factory: *mut c_void = std::ptr::null_mut();
    let hr = unsafe { create_factory(&iid_factory1 as *const Guid, &mut factory as *mut *mut c_void) };
    if hr < 0 || factory.is_null() {
        unsafe {
            FreeLibrary(h_dxgi);
        }
        return Vec::new();
    }

    let mut adapters = Vec::new();
    let factory_vtbl = unsafe { *(factory as *const *const *const c_void) };
    if !factory_vtbl.is_null() {
        let release_factory: ComReleaseFn = unsafe { std::mem::transmute(*factory_vtbl.add(2)) };
        let enum_adapters1: EnumAdapters1Fn = unsafe { std::mem::transmute(*factory_vtbl.add(12)) };

        for idx in 0..16u32 {
            let mut adapter: *mut c_void = std::ptr::null_mut();
            let hr_enum =
                unsafe { enum_adapters1(factory, idx, &mut adapter as *mut *mut c_void) };
            if hr_enum < 0 || adapter.is_null() {
                break;
            }

            let adapter_vtbl = unsafe { *(adapter as *const *const *const c_void) };
            if !adapter_vtbl.is_null() {
                let release_adapter: ComReleaseFn =
                    unsafe { std::mem::transmute(*adapter_vtbl.add(2)) };
                let get_desc1: GetDesc1Fn = unsafe { std::mem::transmute(*adapter_vtbl.add(10)) };

                let mut desc: DxgiAdapterDesc1 = unsafe { std::mem::zeroed() };
                if unsafe { get_desc1(adapter, &mut desc as *mut DxgiAdapterDesc1) } >= 0 {
                    let is_sw = (desc.flags & DXGI_ADAPTER_FLAG_SOFTWARE) != 0
                        || desc.vendor_id == 0x1414;
                    let name = utf16_z_to_string(&desc.description);
                    let upper = name.to_ascii_uppercase();
                    if !is_sw
                        && !name.is_empty()
                        && !upper.contains("MICROSOFT BASIC")
                        && !upper.contains("REMOTE")
                    {
                        let vram_mb = (desc.dedicated_video_memory as u64) / (1024 * 1024);
                        adapters.push((desc.vendor_id, name, vram_mb));
                    }
                }
                unsafe {
                    release_adapter(adapter);
                }
            }
        }
        unsafe {
            release_factory(factory);
        }
    }

    unsafe {
        FreeLibrary(h_dxgi);
    }
    adapters
}

#[cfg(target_os = "windows")]
pub fn detect_gpu_capability() -> GpuCapability {
    #[repr(C)]
    struct DisplayDeviceW {
        cb: u32,
        device_name: [u16; 32],
        device_string: [u16; 128],
        state_flags: u32,
        device_id: [u16; 128],
        device_key: [u16; 128],
    }

    #[link(name = "user32")]
    extern "system" {
        fn EnumDisplayDevicesW(
            lp_device: *const u16,
            i_dev_num: u32,
            lp_display_device: *mut DisplayDeviceW,
            dw_flags: u32,
        ) -> i32;
    }

    let sys_root = std::env::var_os("SystemRoot")
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from(r"C:\Windows"));
    let sys32 = sys_root.join("System32");
    let has_nvcuda = sys32.join("nvcuda.dll").is_file();
    let has_vulkan = sys32.join("vulkan-1.dll").is_file();

    let dxgi_adapters = detect_gpus_via_dxgi();
    if !dxgi_adapters.is_empty() {
        let best_nvidia = dxgi_adapters
            .iter()
            .filter(|(vid, name, _)| *vid == 0x10DE || name.to_ascii_uppercase().contains("NVIDIA"))
            .max_by_key(|(_, _, vram)| *vram)
            .cloned();

        if let Some((_, name, vram)) = best_nvidia {
            let backend = if has_nvcuda {
                GpuBackend::Cuda
            } else if has_vulkan {
                GpuBackend::Vulkan
            } else {
                GpuBackend::Cpu
            };
            return GpuCapability {
                backend,
                gpu_name: Some(name),
                vram_mb: Some(vram),
            };
        }

        if let Some((_, name, vram)) = dxgi_adapters
            .into_iter()
            .max_by_key(|(vid, _, vram)| (*vram, u8::from(*vid == 0x1002)))
        {
            let backend = if has_vulkan {
                GpuBackend::Vulkan
            } else {
                GpuBackend::Cpu
            };
            return GpuCapability {
                backend,
                gpu_name: Some(name),
                vram_mb: Some(vram),
            };
        }
    }

    let mut best_nvidia: Option<String> = None;
    let mut best_other_hw: Option<String> = None;

    for idx in 0..16u32 {
        let mut dd = DisplayDeviceW {
            cb: std::mem::size_of::<DisplayDeviceW>() as u32,
            device_name: [0; 32],
            device_string: [0; 128],
            state_flags: 0,
            device_id: [0; 128],
            device_key: [0; 128],
        };
        let ok = unsafe { EnumDisplayDevicesW(std::ptr::null(), idx, &mut dd as *mut _, 0) };
        if ok == 0 {
            break;
        }
        let name = utf16_z_to_string(&dd.device_string);
        let dev_id = utf16_z_to_string(&dd.device_id).to_ascii_uppercase();
        let name_upper = name.to_ascii_uppercase();

        // Skip software/virtual render adapters
        if name.is_empty()
            || name_upper.contains("MICROSOFT BASIC")
            || name_upper.contains("REMOTE")
            || dev_id.contains("VEN_1414")
        {
            continue;
        }

        if dev_id.contains("VEN_10DE") || name_upper.contains("NVIDIA") {
            if best_nvidia.is_none() {
                best_nvidia = Some(name);
            }
        } else if dev_id.contains("VEN_1002")
            || dev_id.contains("VEN_8086")
            || name_upper.contains("AMD")
            || name_upper.contains("RADEON")
            || name_upper.contains("INTEL")
        {
            if best_other_hw.is_none() {
                best_other_hw = Some(name);
            }
        }
    }

    if let Some(nv) = best_nvidia {
        if has_nvcuda {
            return GpuCapability {
                backend: GpuBackend::Cuda,
                gpu_name: Some(nv),
                vram_mb: None,
            };
        }
        if has_vulkan {
            return GpuCapability {
                backend: GpuBackend::Vulkan,
                gpu_name: Some(nv),
                vram_mb: None,
            };
        }
        return GpuCapability {
            backend: GpuBackend::Cpu,
            gpu_name: Some(nv),
            vram_mb: None,
        };
    }

    if let Some(other) = best_other_hw {
        if has_vulkan {
            return GpuCapability {
                backend: GpuBackend::Vulkan,
                gpu_name: Some(other),
                vram_mb: None,
            };
        }
        return GpuCapability {
            backend: GpuBackend::Cpu,
            gpu_name: Some(other),
            vram_mb: None,
        };
    }

    GpuCapability {
        backend: GpuBackend::Cpu,
        gpu_name: None,
        vram_mb: None,
    }
}

#[cfg(not(target_os = "windows"))]
pub fn detect_gpu_capability() -> GpuCapability {
    GpuCapability {
        backend: GpuBackend::Cpu,
        gpu_name: None,
        vram_mb: None,
    }
}

#[cfg(target_os = "windows")]
fn utf16_z_to_string(buf: &[u16]) -> String {
    let len = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
    String::from_utf16_lossy(&buf[..len]).trim().to_string()
}

#[cfg(target_os = "windows")]
fn query_system_memory_mb() -> (u64, u64) {
    #[repr(C)]
    struct MemoryStatusEx {
        dw_length: u32,
        dw_memory_load: u32,
        ull_total_phys: u64,
        ull_avail_phys: u64,
        ull_total_page_file: u64,
        ull_avail_page_file: u64,
        ull_total_virtual: u64,
        ull_avail_virtual: u64,
        ull_avail_extended_virtual: u64,
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn GlobalMemoryStatusEx(lp_buffer: *mut MemoryStatusEx) -> i32;
    }

    let mut status = MemoryStatusEx {
        dw_length: std::mem::size_of::<MemoryStatusEx>() as u32,
        dw_memory_load: 0,
        ull_total_phys: 0,
        ull_avail_phys: 0,
        ull_total_page_file: 0,
        ull_avail_page_file: 0,
        ull_total_virtual: 0,
        ull_avail_virtual: 0,
        ull_avail_extended_virtual: 0,
    };

    let ok = unsafe { GlobalMemoryStatusEx(&mut status as *mut MemoryStatusEx) };
    if ok != 0 {
        (
            status.ull_total_phys / (1024 * 1024),
            status.ull_avail_phys / (1024 * 1024),
        )
    } else {
        (0, 0)
    }
}

#[cfg(not(target_os = "windows"))]
fn query_system_memory_mb() -> (u64, u64) {
    (0, 0)
}

pub fn model_spec(id: TranscriberModelId) -> &'static ModelSpec {
    MODEL_SPECS
        .iter()
        .find(|s| s.id == id)
        .unwrap_or(&MODEL_SPECS[0])
}

pub fn whisper_root_dir(models_dir: &Path) -> PathBuf {
    models_dir.join("whisper")
}

pub fn whisper_bin_dir(models_dir: &Path) -> PathBuf {
    whisper_root_dir(models_dir).join("bin")
}

pub fn whisper_cli_path(models_dir: &Path) -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        whisper_bin_dir(models_dir).join("whisper-cli.exe")
    }
    #[cfg(not(target_os = "windows"))]
    {
        whisper_bin_dir(models_dir).join("whisper-cli")
    }
}

pub fn installed_engine_backend(models_dir: &Path) -> String {
    let marker = whisper_bin_dir(models_dir).join(".backend");
    fs::read_to_string(marker)
        .ok()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "cpu".to_string())
}

pub fn whisper_model_path(models_dir: &Path, id: TranscriberModelId) -> PathBuf {
    whisper_root_dir(models_dir).join(model_spec(id).filename)
}

pub fn is_model_installed(models_dir: &Path, id: TranscriberModelId) -> bool {
    let p = whisper_model_path(models_dir, id);
    fs::metadata(&p)
        .map(|m| m.is_file() && m.len() > 1_000_000)
        .unwrap_or(false)
}

pub fn has_any_installed_model(models_dir: &Path) -> Option<TranscriberModelId> {
    // Prefer the highest-accuracy installed model automatically
    for id in [
        TranscriberModelId::LargeV3TurboQ5_0,
        TranscriberModelId::MediumQ5_0,
        TranscriberModelId::SmallQ5_1,
        TranscriberModelId::BaseQ5_1,
        TranscriberModelId::TinyQ5_1,
    ] {
        if is_model_installed(models_dir, id) {
            return Some(id);
        }
    }
    None
}

pub fn parse_model_id_str(raw: &str) -> Option<TranscriberModelId> {
    match raw.trim() {
        "tiny-q5_1" => Some(TranscriberModelId::TinyQ5_1),
        "base-q5_1" => Some(TranscriberModelId::BaseQ5_1),
        "small-q5_1" => Some(TranscriberModelId::SmallQ5_1),
        "medium-q5_0" => Some(TranscriberModelId::MediumQ5_0),
        "large-v3-turbo-q5_0" => Some(TranscriberModelId::LargeV3TurboQ5_0),
        _ => None,
    }
}

pub fn resolve_effective_model_id(
    _models_dir: &Path,
    requested: Option<TranscriberModelId>,
) -> TranscriberModelId {
    if let Some(id) = requested {
        return id;
    }
    detect_hardware_profile().recommended_model
}

pub fn build_transcriber_status(models_dir: &Path, is_busy: bool) -> TranscriberStatus {
    let engine_installed = whisper_cli_path(models_dir).is_file();
    let hw = detect_hardware_profile();
    let active_backend = if engine_installed {
        installed_engine_backend(models_dir)
    } else {
        hw.gpu.backend.as_str().to_string()
    };
    let models = MODEL_SPECS
        .iter()
        .map(|spec| {
            let p = whisper_root_dir(models_dir).join(spec.filename);
            let meta = fs::metadata(&p).ok();
            let size_bytes = meta.as_ref().map(|m| m.len());
            let installed = meta.map(|m| m.is_file() && m.len() > 1_000_000).unwrap_or(false);
            TranscriberModelInfo {
                id: spec.id,
                label: spec.label.to_string(),
                description: spec.description.to_string(),
                approx_size_mb: spec.approx_size_mb,
                approx_ram_mb: spec.approx_ram_mb,
                installed,
                size_bytes,
            }
        })
        .collect();

    TranscriberStatus {
        engine_installed,
        models_dir: whisper_root_dir(models_dir).to_string_lossy().to_string(),
        is_busy,
        system_ram_mb: hw.total_ram_mb,
        available_ram_mb: hw.available_ram_mb,
        cpu_cores: hw.cpu_cores,
        gpu_backend: active_backend,
        gpu_name: hw.gpu.gpu_name,
        gpu_vram_mb: hw.gpu.vram_mb,
        recommended_model: hw.recommended_model,
        hardware_note: hw.note,
        models,
    }
}

pub fn ensure_whisper_engine<F>(
    models_dir: &Path,
    gpu_only: bool,
    mut on_progress: F,
) -> Result<PathBuf, String>
where
    F: FnMut(u8, &str),
{
    let cli_path = whisper_cli_path(models_dir);
    let gpu = detect_gpu_capability();
    let gpu_probe_marker = whisper_bin_dir(models_dir).join(".gpu_checked");

    if gpu_only && gpu.backend == GpuBackend::Cpu {
        return Err(
            "No compatible NVIDIA CUDA or Vulkan GPU detected. GPU-only transcription is enabled by default."
                .to_string(),
        );
    }

    if cli_path.is_file() {
        let current_backend = installed_engine_backend(models_dir);
        let is_gpu_installed = current_backend == "cuda" || current_backend == "vulkan";
        if is_gpu_installed {
            return Ok(cli_path);
        }
        if !gpu_only && (gpu.backend == GpuBackend::Cpu || gpu_probe_marker.is_file()) {
            return Ok(cli_path);
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        return Err("Automatic prebuilt Whisper engine download currently targets Windows; place `whisper-cli` in the models/whisper/bin folder.".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        let bin_dir = whisper_bin_dir(models_dir);
        fs::create_dir_all(&bin_dir)
            .map_err(|e| format!("Failed creating install models directory: {}", e))?;

        let upgrading_existing_cpu = cli_path.is_file();
        on_progress(5, "Finding fast lyrics engine...");

        let candidates =
            resolve_windows_whisper_zip_candidates(&gpu, upgrading_existing_cpu || gpu_only);
        let zip_path = whisper_root_dir(models_dir).join("whisper-engine.zip.part");

        let mut last_err = if gpu_only {
            String::from("No graphics card lyrics engine was available to download.")
        } else {
            String::from("Could not download the lyrics engine.")
        };
        let mut winning_backend: Option<&'static str> = None;

        for (url, backend_tag) in candidates {
            if gpu_only && backend_tag == "cpu" {
                continue;
            }
            let _ = fs::remove_file(&zip_path);
            let label = match backend_tag {
                "cuda" | "vulkan" => "Downloading graphics card engine...",
                _ => "Downloading lyrics engine...",
            };
            match download_url_to_file(&url, &zip_path, Some(45 * 1_048_576), |pct| {
                let mapped = 5 + ((pct as u16 * 75) / 100) as u8;
                on_progress(mapped, label);
            }) {
                Ok(()) => {
                    winning_backend = Some(backend_tag);
                    break;
                }
                Err(err) => {
                    log::warn!("Whisper runtime candidate {} failed: {}", url, err);
                    last_err = err;
                }
            }
        }

        let Some(backend_tag) = winning_backend else {
            let _ = fs::remove_file(&zip_path);
            if upgrading_existing_cpu && !gpu_only {
                let _ = fs::write(&gpu_probe_marker, b"checked");
                return Ok(cli_path);
            }
            return Err(last_err);
        };

        on_progress(85, "Unpacking lyrics engine...");
        extract_whisper_zip(&zip_path, &bin_dir)?;
        let _ = fs::remove_file(&zip_path);

        if !cli_path.is_file() {
            return Err("Downloaded Whisper archive did not contain whisper-cli.exe.".to_string());
        }

        let _ = fs::write(bin_dir.join(".backend"), backend_tag);
        let _ = fs::write(&gpu_probe_marker, b"checked");
        on_progress(100, "Whisper runtime ready.");
        Ok(cli_path)
    }
}

/// Switches an incompatible CUDA runtime to a Vulkan GPU runtime when available.
#[cfg(target_os = "windows")]
pub fn install_vulkan_gpu_fallback(models_dir: &Path) -> Result<PathBuf, String> {
    let vulkan = GpuCapability {
        backend: GpuBackend::Vulkan,
        gpu_name: None,
        vram_mb: None,
    };
    let bin_dir = whisper_bin_dir(models_dir);
    fs::create_dir_all(&bin_dir)
        .map_err(|e| format!("Failed creating install models directory: {}", e))?;
    let zip_path = whisper_root_dir(models_dir).join("whisper-engine-vulkan.zip.part");
    let candidates = resolve_windows_whisper_zip_candidates(&vulkan, true);
    for (url, tag) in candidates {
        if tag != "vulkan" {
            continue;
        }
        let _ = fs::remove_file(&zip_path);
        if download_url_to_file(&url, &zip_path, None, |_| {}).is_ok() {
            extract_whisper_zip(&zip_path, &bin_dir)?;
            let _ = fs::remove_file(&zip_path);
            let _ = fs::write(bin_dir.join(".backend"), "vulkan");
            let cli = whisper_cli_path(models_dir);
            if cli.is_file() {
                return Ok(cli);
            }
        }
    }
    let _ = fs::remove_file(&zip_path);
    Err("No Vulkan GPU fallback runtime package available.".to_string())
}

/// Forces installation of the portable CPU Whisper runtime if a GPU runtime failed on driver DLLs.
#[cfg(target_os = "windows")]
pub fn install_cpu_fallback_engine(models_dir: &Path) -> Result<PathBuf, String> {
    let cpu = GpuCapability {
        backend: GpuBackend::Cpu,
        gpu_name: None,
        vram_mb: None,
    };
    let bin_dir = whisper_bin_dir(models_dir);
    fs::create_dir_all(&bin_dir)
        .map_err(|e| format!("Failed creating install models directory: {}", e))?;
    let zip_path = whisper_root_dir(models_dir).join("whisper-engine-cpu.zip.part");
    let candidates = resolve_windows_whisper_zip_candidates(&cpu, false);
    for (url, _) in candidates {
        let _ = fs::remove_file(&zip_path);
        if download_url_to_file(&url, &zip_path, None, |_| {}).is_ok() {
            extract_whisper_zip(&zip_path, &bin_dir)?;
            let _ = fs::remove_file(&zip_path);
            let _ = fs::write(bin_dir.join(".backend"), "cpu");
            let cli = whisper_cli_path(models_dir);
            if cli.is_file() {
                return Ok(cli);
            }
        }
    }
    let _ = fs::remove_file(&zip_path);
    Err("Could not download portable CPU fallback runtime.".to_string())
}

pub fn ensure_whisper_model<F>(
    models_dir: &Path,
    id: TranscriberModelId,
    mut on_progress: F,
) -> Result<PathBuf, String>
where
    F: FnMut(u8, &str),
{
    let spec = model_spec(id);
    let root = whisper_root_dir(models_dir);
    fs::create_dir_all(&root)
        .map_err(|e| format!("Failed creating models directory: {}", e))?;

    let final_path = root.join(spec.filename);
    if is_model_installed(models_dir, id) {
        return Ok(final_path);
    }

    let part_path = root.join(format!("{}.part", spec.filename));
    let msg = format!("Downloading {} (~{} MB)...", spec.label, spec.approx_size_mb);
    on_progress(1, &msg);

    let fallback_bytes = Some(u64::from(spec.approx_size_mb) * 1_048_576);
    download_url_to_file(spec.url, &part_path, fallback_bytes, |pct| {
        on_progress(pct, &msg);
    })?;

    if final_path.exists() {
        let _ = fs::remove_file(&final_path);
    }
    fs::rename(&part_path, &final_path)
        .map_err(|e| format!("Could not save downloaded model: {}", e))?;

    on_progress(100, "Model ready.");
    Ok(final_path)
}

pub fn delete_whisper_model(models_dir: &Path, id: TranscriberModelId) -> Result<(), String> {
    let path = whisper_model_path(models_dir, id);
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("Could not delete model file: {}", e))?;
    }
    let part = whisper_root_dir(models_dir).join(format!("{}.part", model_spec(id).filename));
    if part.exists() {
        let _ = fs::remove_file(part);
    }
    Ok(())
}

/// Removes unused Whisper model files (`.bin` and `.bin.part`) in `models/whisper/`,
/// keeping `keep_id` along with the lightweight Fast Light pre-scan model (`tiny-q5_1`).
pub fn prune_unused_whisper_models(
    models_dir: &Path,
    keep_id: TranscriberModelId,
) -> Result<usize, String> {
    prune_unused_whisper_models_keeping(models_dir, &[keep_id, TranscriberModelId::TinyQ5_1])
}

/// Removes all Whisper model files not listed in `keep_ids` once the primary target
/// (`keep_ids[0]`) is verified installed on disk.
pub fn prune_unused_whisper_models_keeping(
    models_dir: &Path,
    keep_ids: &[TranscriberModelId],
) -> Result<usize, String> {
    let Some(&primary_keep) = keep_ids.first() else {
        return Ok(0);
    };
    if !is_model_installed(models_dir, primary_keep) {
        return Ok(0);
    }
    let root = whisper_root_dir(models_dir);
    let mut removed = 0usize;

    for spec in MODEL_SPECS {
        if !keep_ids.contains(&spec.id) {
            let p = root.join(spec.filename);
            if p.is_file() {
                fs::remove_file(&p)
                    .map_err(|e| format!("Could not delete unused model {}: {}", spec.filename, e))?;
                removed += 1;
            }
            let part = root.join(format!("{}.part", spec.filename));
            if part.is_file() && fs::remove_file(&part).is_ok() {
                removed += 1;
            }
        }
    }

    if let Ok(entries) = fs::read_dir(&root) {
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_file() {
                continue;
            }
            let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
                continue;
            };
            if keep_ids.iter().any(|&id| model_spec(id).filename == name) {
                continue;
            }
            let lower = name.to_ascii_lowercase();
            let is_ggml_model =
                lower.starts_with("ggml-") && (lower.ends_with(".bin") || lower.ends_with(".bin.part"));
            if is_ggml_model {
                if fs::remove_file(&path).is_ok() {
                    removed += 1;
                }
            }
        }
    }

    Ok(removed)
}

fn build_http_agent() -> ureq::Agent {
    ureq::AgentBuilder::new()
        .redirects(10)
        .timeout_connect(Duration::from_secs(15))
        .timeout_read(Duration::from_secs(120))
        .build()
}

#[cfg(target_os = "windows")]
fn resolve_windows_whisper_zip_candidates(
    gpu: &GpuCapability,
    gpu_only: bool,
) -> Vec<(String, &'static str)> {
    let mut urls: Vec<(String, &'static str)> = Vec::new();
    let agent = build_http_agent();
    let is_x86 = cfg!(target_pointer_width = "32");
    let is_arm64 = cfg!(target_arch = "aarch64");

    let push_unique = |list: &mut Vec<(String, &'static str)>, u: &str, tag: &'static str| {
        if !list.iter().any(|(existing, _)| existing == u) {
            list.push((u.to_string(), tag));
        }
    };

    if let Ok(resp) = agent
        .get(WHISPER_RELEASES_API)
        .set("User-Agent", "Spot-Desktop-Music-Player")
        .set("Accept", "application/vnd.github+json")
        .call()
    {
        if let Ok(releases) = resp.into_json::<Vec<serde_json::Value>>() {
            let mut cuda_candidates: Vec<(String, &'static str)> = Vec::new();
            let mut vulkan_candidates: Vec<(String, &'static str)> = Vec::new();
            let mut cpu_candidates: Vec<(String, &'static str)> = Vec::new();

            for rel in &releases {
                let Some(assets) = rel.get("assets").and_then(|a| a.as_array()) else {
                    continue;
                };
                for asset in assets {
                    let raw_name = asset.get("name").and_then(|n| n.as_str()).unwrap_or("");
                    let name = raw_name.to_ascii_lowercase();
                    if !name.ends_with(".zip") {
                        continue;
                    }
                    let Some(url) = asset
                        .get("browser_download_url")
                        .and_then(|v| v.as_str())
                    else {
                        continue;
                    };

                    if is_arm64 {
                        if name.contains("arm64") && name.contains("win") {
                            push_unique(&mut cpu_candidates, url, "cpu");
                        }
                        continue;
                    }
                    if is_x86 {
                        if name == "whisper-bin-win32.zip" {
                            push_unique(&mut cpu_candidates, url, "cpu");
                        }
                        continue;
                    }

                    // 64-bit Windows: categorize CUDA, Vulkan, and CPU packages
                    if (name.contains("cublas") || name.contains("cuda")) && name.contains("x64") {
                        // Prefer CUDA 12 builds first
                        if name.contains("12.") || name.contains("cublas-12") {
                            cuda_candidates.insert(0, (url.to_string(), "cuda"));
                        } else {
                            push_unique(&mut cuda_candidates, url, "cuda");
                        }
                    } else if name.contains("vulkan") && (name.contains("x64") || name.contains("win")) {
                        push_unique(&mut vulkan_candidates, url, "vulkan");
                    } else if name == "whisper-bin-x64.zip" || name == "whisper-blas-bin-x64.zip" {
                        push_unique(&mut cpu_candidates, url, "cpu");
                    }
                }
            }

            match gpu.backend {
                GpuBackend::Cuda => {
                    for (u, t) in cuda_candidates {
                        push_unique(&mut urls, &u, t);
                    }
                    for (u, t) in vulkan_candidates {
                        push_unique(&mut urls, &u, t);
                    }
                }
                GpuBackend::Vulkan => {
                    for (u, t) in vulkan_candidates {
                        push_unique(&mut urls, &u, t);
                    }
                }
                GpuBackend::Cpu => {}
            }

            if !gpu_only {
                for (u, t) in cpu_candidates {
                    push_unique(&mut urls, &u, t);
                }
            }
        }
    }

    if !gpu_only {
        if let Ok(resp) = agent
            .get(SCOOP_WHISPER_MANIFEST)
            .set("User-Agent", "Spot-Desktop-Music-Player")
            .call()
        {
            if let Ok(manifest) = resp.into_json::<serde_json::Value>() {
                let arch_key = if is_arm64 {
                    "arm64"
                } else if is_x86 {
                    "32bit"
                } else {
                    "64bit"
                };
                if let Some(u) = manifest
                    .get("architecture")
                    .and_then(|a| a.get(arch_key))
                    .and_then(|b| b.get("url"))
                    .and_then(|v| v.as_str())
                {
                    push_unique(&mut urls, u, "cpu");
                }
            }
        }

        let fallbacks = if is_x86 {
            WIN_X86_FALLBACK_URLS
        } else {
            WIN_X64_FALLBACK_URLS
        };
        for &fb in fallbacks {
            push_unique(&mut urls, fb, "cpu");
        }
    }

    urls
}

fn download_url_to_file<F>(
    url: &str,
    dest_path: &Path,
    fallback_total_bytes: Option<u64>,
    mut on_pct: F,
) -> Result<(), String>
where
    F: FnMut(u8),
{
    let agent = build_http_agent();
    let resp = agent
        .get(url)
        .set("User-Agent", "Spot-Desktop-Music-Player")
        .call()
        .map_err(|e| format!("Network download error: {}", e))?;

    let known_total: Option<u64> = resp
        .header("Content-Length")
        .or_else(|| resp.header("X-Linked-Size"))
        .and_then(|h| h.parse::<u64>().ok())
        .filter(|&t| t > 0)
        .or_else(|| fallback_total_bytes.filter(|&t| t > 0));

    let mut reader = resp.into_reader();
    let mut out = File::create(dest_path)
        .map_err(|e| format!("Could not write download file {:?}: {}", dest_path, e))?;

    let mut buf = vec![0u8; 64 * 1024];
    let mut downloaded: u64 = 0;
    let mut last_pct: u8 = 0;
    let mut last_step_bytes: u64 = 0;

    loop {
        let read = reader
            .read(&mut buf)
            .map_err(|e| format!("Download stopped unexpectedly: {}", e))?;
        if read == 0 {
            break;
        }
        out.write_all(&buf[..read])
            .map_err(|e| format!("Could not save file to disk: {}", e))?;
        downloaded += read as u64;

        if let Some(total) = known_total {
            let pct = ((downloaded.saturating_mul(100)) / total).clamp(1, 99) as u8;
            if pct != last_pct {
                last_pct = pct;
                on_pct(pct);
            }
        } else if downloaded.saturating_sub(last_step_bytes) >= 262_144 {
            last_step_bytes = downloaded;
            let step = (last_pct + 2).min(95);
            if step != last_pct {
                last_pct = step;
                on_pct(step);
            }
        }
    }

    if downloaded < 1_000_000 {
        return Err(format!(
            "Downloaded file from {} was unexpectedly small ({} bytes).",
            url, downloaded
        ));
    }

    out.flush().map_err(|e| e.to_string())?;
    on_pct(100);
    Ok(())
}

#[cfg(target_os = "windows")]
fn extract_whisper_zip(zip_path: &Path, bin_dir: &Path) -> Result<(), String> {
    let file = File::open(zip_path).map_err(|e| format!("Could not open archive: {}", e))?;
    let mut archive =
        ZipArchive::new(file).map_err(|e| format!("Invalid Whisper zip archive: {}", e))?;

    // Clear stale backend DLLs/EXEs only after confirming the new archive is valid
    if let Ok(entries) = fs::read_dir(bin_dir) {
        for entry in entries.flatten() {
            let p = entry.path();
            if p.is_file() {
                if let Some(ext) = p.extension().and_then(|e| e.to_str()) {
                    if ext.eq_ignore_ascii_case("dll") || ext.eq_ignore_ascii_case("exe") {
                        let _ = fs::remove_file(p);
                    }
                }
            }
        }
    }

    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
        if entry.is_dir() {
            continue;
        }
        let Some(safe_path) = entry.enclosed_name() else {
            continue;
        };
        let Some(file_name) = safe_path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };

        let lower = file_name.to_ascii_lowercase();
        let is_runtime_bin =
            lower == "whisper-cli.exe" || lower == "main.exe" || lower.ends_with(".dll");
        if !is_runtime_bin {
            continue;
        }

        let target_name = if lower == "main.exe" {
            "whisper-cli.exe"
        } else {
            file_name
        };
        let out_path = bin_dir.join(target_name);
        let mut out_file = File::create(&out_path)
            .map_err(|e| format!("Failed extracting {}: {}", target_name, e))?;
        io::copy(&mut entry, &mut out_file)
            .map_err(|e| format!("Failed writing {}: {}", target_name, e))?;
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn selects_model_across_hardware_ram_and_vram_tiers() {
        let cpu_only = GpuCapability {
            backend: GpuBackend::Cpu,
            gpu_name: None,
            vram_mb: None,
        };
        let gt710_1gb = GpuCapability {
            backend: GpuBackend::Cuda,
            gpu_name: Some("NVIDIA GeForce GT 710".to_string()),
            vram_mb: Some(1_024),
        };
        let gtx_2gb = GpuCapability {
            backend: GpuBackend::Cuda,
            gpu_name: Some("NVIDIA GeForce GTX 1050".to_string()),
            vram_mb: Some(2_048),
        };
        let rtx_4gb = GpuCapability {
            backend: GpuBackend::Cuda,
            gpu_name: Some("NVIDIA GeForce RTX 3050".to_string()),
            vram_mb: Some(4_096),
        };
        let rtx_8gb = GpuCapability {
            backend: GpuBackend::Cuda,
            gpu_name: Some("NVIDIA GeForce RTX 3070".to_string()),
            vram_mb: Some(8_192),
        };

        assert_eq!(
            select_recommended_model(4_096, 2_048, 4, &cpu_only).0,
            TranscriberModelId::TinyQ5_1
        );
        assert_eq!(
            select_recommended_model(8_192, 1_000, 4, &rtx_8gb).0,
            TranscriberModelId::TinyQ5_1
        );
        assert_eq!(
            select_recommended_model(8_192, 4_096, 2, &cpu_only).0,
            TranscriberModelId::TinyQ5_1
        );
        assert_eq!(
            select_recommended_model(12_288, 8_192, 4, &gt710_1gb).0,
            TranscriberModelId::BaseQ5_1
        );
        assert_eq!(
            select_recommended_model(8_192, 5_000, 4, &gtx_2gb).0,
            TranscriberModelId::SmallQ5_1
        );
        assert_eq!(
            select_recommended_model(12_288, 7_000, 8, &rtx_4gb).0,
            TranscriberModelId::MediumQ5_0
        );
        assert_eq!(
            select_recommended_model(16_384, 10_000, 12, &rtx_8gb).0,
            TranscriberModelId::LargeV3TurboQ5_0
        );
    }

    #[test]
    fn prunes_old_unused_whisper_models_when_target_is_installed() {
        let tmp = std::env::temp_dir().join(format!(
            "spot_prune_test_{}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let root = whisper_root_dir(&tmp);
        fs::create_dir_all(&root).unwrap();

        let big_payload = vec![1u8; 1_200_000];
        let tiny = root.join(model_spec(TranscriberModelId::TinyQ5_1).filename);
        let base = root.join(model_spec(TranscriberModelId::BaseQ5_1).filename);
        let small = root.join(model_spec(TranscriberModelId::SmallQ5_1).filename);
        let stale_part = root.join("ggml-medium-q5_0.bin.part");
        fs::write(&tiny, &big_payload).unwrap();
        fs::write(&base, &big_payload).unwrap();
        fs::write(&small, &big_payload).unwrap();
        fs::write(&stale_part, b"partial").unwrap();

        let removed =
            prune_unused_whisper_models(&tmp, TranscriberModelId::SmallQ5_1).unwrap();
        assert!(removed >= 2);
        assert!(small.is_file());
        assert!(tiny.is_file());
        assert!(!base.exists());
        assert!(!stale_part.exists());

        let _ = fs::remove_dir_all(&tmp);
    }
}
