"""Jalankan seluruh pipeline (Tahap 1–9) dari terminal.

Jalankan dari folder `ml/`:
    python -m intent_classifier.train
    python -m intent_classifier.train --no-save      # evaluasi saja, model tidak disimpan
    python -m intent_classifier.train --data "D:/data/ds_data"   # folder berisi train_intent.csv & test_intent.csv
"""

import argparse
from pathlib import Path

from . import config
from .pipeline import PipelineRun


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--data", type=Path, default=config.DATA_DIR, help="Folder berisi train_intent.csv dan test_intent.csv")
    p.add_argument("--no-save", action="store_true", help="Jangan simpan model final")
    args = p.parse_args()
    PipelineRun(args.data).run_all(save=not args.no_save)


if __name__ == "__main__":
    main()
