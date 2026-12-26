def numeric_type[T: AnyType]() -> DType:
    comptime if T == Int8:
        return .int8
    elif T == Int16:
        return .int16
    elif T == Int32:
        return .int32
    elif T == Int64:
        return .int64
    elif T == UInt8:
        return .uint8
    elif T == UInt16:
        return .uint16
    elif T == UInt32:
        return .uint32
    elif T == UInt64:
        return .uint64
    elif T == Float16:
        return .float16
    elif T == BFloat16:
        return .bfloat16
    elif T == Float32:
        return .float32
    else:
        comptime assert T == Float64, "The device operation needs a scalar number"
        return .float64
