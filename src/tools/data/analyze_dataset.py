import json
import sys
from pathlib import Path

import pandas as pd


def analyze_dataset(file_path: str) -> dict:
    path = Path(file_path).resolve()

    if not path.is_file():
        raise FileNotFoundError(
            f"Dataset not found: {path}"
        )

    if path.suffix.lower() != ".csv":
        raise ValueError(
            "Currently, only CSV files are supported."
        )

    df = pd.read_csv(path)

    missing = df.isna().sum()

    missing_report = {
        str(column): {
            "count": int(missing[column]),
            "percentage": round(
                float(missing[column] / max(len(df), 1) * 100),
                2,
            ),
        }
        for column in df.columns
    }

    numeric_df = df.select_dtypes(include="number")

    if not numeric_df.empty:
        statistics = (
            numeric_df.describe()
            .round(3)
            .to_dict()
        )
    else:
        statistics = {}

    result = {
        "file": path.name,
        "rows": int(len(df)),
        "columns": int(len(df.columns)),
        "column_names": [
            str(column) for column in df.columns
        ],
        "data_types": {
            str(column): str(dtype)
            for column, dtype in df.dtypes.items()
        },
        "missing_values": missing_report,
        "duplicate_rows": int(df.duplicated().sum()),
        "numeric_statistics": statistics,
        "memory_usage_bytes": int(
            df.memory_usage(deep=True).sum()
        ),
    }

    return result


def main() -> None:
    if len(sys.argv) != 2:
        print(
            json.dumps({
                "error": (
                    "Usage: python analyze_dataset.py <csv-file>"
                )
            }),
            file=sys.stderr,
        )
        sys.exit(2)

    try:
        result = analyze_dataset(sys.argv[1])
        print(json.dumps(result, indent=2, default=str))
    except Exception as exc:
        print(
            json.dumps({"error": str(exc)}),
            file=sys.stderr,
        )
        sys.exit(1)


if __name__ == "__main__":
    main()