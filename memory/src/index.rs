#![allow(non_snake_case)]

use std::mem::MaybeUninit;
use tsonic_runtime::{Failure, fault};

// SAFETY contract on the native binding: a closed Plain type has no drop
// action, reference or invalid zero representation. No Copy bound follows.
// Initialize padding as well, before constructing even a transient &[T].
/// # Safety
/// T must accept all-zero storage and have no release obligations.
pub unsafe fn listMemory<T>(count: u32, _kind: u8) -> Result<Vec<T>, Failure> {
    let mut items = Vec::<T>::new();
    let n = count as usize;
    items
        .try_reserve_exact(n)
        .map_err(|e| fault::from_native(e, "unfilled"))?;
    unsafe {
        items.as_mut_ptr().write_bytes(0, n);
        items.set_len(n);
    }
    Ok(items)
}

/// # Safety
/// As for listMemory. The binding instantiates N from the fixed result.
pub unsafe fn arrayMemory<T, const N: usize>(count: u32, _kind: u8) -> [T; N] {
    assert_eq!(count as usize, N, "fixed array extent differs from binding");
    unsafe { MaybeUninit::<[T; N]>::zeroed().assume_init() }
}
