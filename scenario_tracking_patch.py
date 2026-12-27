
from pathlib import Path
from datetime import datetime
import shutil
import sys

ROOT = Path(__file__).resolve().parent
STAMP = datetime.now().strftime("%Y%m%d_%H%M%S")

PATCHES = {
    "backend/main.py": [
        (
            '    oldbalance_dest: float = Field(ge=0)\n\n\nclass RegisterRequest',
            '    oldbalance_dest: float = Field(ge=0)\n'
            '    simulation_scenario: Literal[\n'
            '        "NORMAL", "FRAUD", "MIXED", "UNSPECIFIED"\n'
            '    ] = "UNSPECIFIED"\n\n\nclass RegisterRequest'
        ),
        (
            '    result["behaviour_analysis"] = analyze_user_transaction(\n',
            '    result["simulation_scenario"] = transaction.simulation_scenario\n\n'
            '    result["behaviour_analysis"] = analyze_user_transaction(\n'
        ),
    ],
    "backend/database.py": [
        (
            '            "explanation": "TEXT",\n'
            '            "user_id": "INTEGER REFERENCES users(id)"',
            '            "explanation": "TEXT",\n'
            '            "user_id": "INTEGER REFERENCES users(id)",\n'
            '            "simulation_scenario": "TEXT NOT NULL DEFAULT \'UNSPECIFIED\'"'
        ),
        (
            '                receiver_merchant_id, bank_id, explanation, user_id\n'
            '            )\n'
            '            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            '                receiver_merchant_id, bank_id, explanation, user_id,\n'
            '                simulation_scenario\n'
            '            )\n'
            '            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        ),
        (
            '            explanation_json,\n'
            '            user_id\n'
            '        ))',
            '            explanation_json,\n'
            '            user_id,\n'
            '            data.get("simulation_scenario", "UNSPECIFIED")\n'
            '        ))'
        ),
    ],
    "src/pages/Simulator.jsx": [
        (
            '          transaction_type: type,\n'
            '          step: 400 + Math.floor(Math.random() * 100),',
            '          transaction_type: type,\n'
            '          simulation_scenario: scenario.toUpperCase(),\n'
            '          step: 400 + Math.floor(Math.random() * 100),'
        ),
    ],
}


def stop(message):
    print("\nSTOP:", message)
    sys.exit(1)


print("DT-UPI Scenario Tracking Patch")
print("=" * 40)

# Read and validate every source before changing anything.
originals = {}

for filename, replacements in PATCHES.items():
    path = ROOT / filename

    if not path.is_file():
        stop(f"File not found: {filename}")

    content = path.read_text(encoding="utf-8")

    for old, new in replacements:
        count = content.count(old)
        if count != 1:
            stop(
                f"{filename}: expected one exact source match, "
                f"found {count}. No project files changed."
            )

        content = content.replace(old, new, 1)

    originals[filename] = content

# Create backups before applying changes.
for filename in PATCHES:
    path = ROOT / filename
    backup = path.with_name(
        path.name + f".before_scenario_tracking_{STAMP}.bak"
    )
    shutil.copy2(path, backup)
    print("BACKUP:", backup.relative_to(ROOT))

# Apply all validated changes.
for filename, updated_content in originals.items():
    (ROOT / filename).write_text(
        updated_content,
        encoding="utf-8"
    )
    print("PATCHED:", filename)

print("\nSUCCESS: All scenario tracking changes applied.")
print("Next: run the backend syntax check and frontend build.")
