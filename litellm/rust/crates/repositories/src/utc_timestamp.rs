//! Serde helpers that write Prisma's `timestamp(3)` columns, which hold system wall time without a
//! zone, as RFC 3339 strings carrying the local offset, which Python's `datetime.fromisoformat`
//! reads on every supported version (3.10 rejects a `Z` suffix).

use chrono::{DateTime, Local, NaiveDateTime, SecondsFormat, TimeZone};
use serde::Serializer;

/// `at` as the system wall time a `timestamp(3)` column stores, or `None` for a time chrono cannot hold.
pub(crate) fn naive_local(at: jiff::Timestamp) -> Option<NaiveDateTime> {
    DateTime::from_timestamp_micros(at.as_microsecond()).map(|at| at.with_timezone(&Local).naive_local())
}

/// Writes `value` as RFC 3339 in the system timezone with an explicit offset.
pub(crate) fn serialize<S: Serializer>(
    value: &NaiveDateTime,
    serializer: S,
) -> Result<S::Ok, S::Error> {
    let at = Local
        .from_local_datetime(value)
        .single()
        .map(|at| at.fixed_offset())
        .unwrap_or_else(|| value.and_utc().fixed_offset());
    serializer.serialize_str(&at.to_rfc3339_opts(SecondsFormat::AutoSi, false))
}

/// [`serialize`] for nullable columns, writing `null` for a missing value.
pub(crate) mod option {
    use chrono::NaiveDateTime;
    use serde::Serializer;

    pub fn serialize<S: Serializer>(
        value: &Option<NaiveDateTime>,
        serializer: S,
    ) -> Result<S::Ok, S::Error> {
        match value {
            Some(value) => super::serialize(value, serializer),
            None => serializer.serialize_none(),
        }
    }
}
