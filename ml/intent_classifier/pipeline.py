"""Menjalankan Tahap 1–9 berurutan. Dipakai oleh notebook (per langkah) dan `train.py` (sekaligus)."""

import json
from pathlib import Path

import pandas as pd

from . import config
from .data import composition, load_dataset, remove_leakage, similarity_groups, split_by_source
from .evaluation import (best_params, check_targets, confidence_threshold, evaluate, f1_per_intent, latency_ms,
                         macro_f1, model_size_mb, select_model, tune)
from .models import build_model
from .persist import save_model


class PipelineRun:
    def __init__(self, data_path=config.DATA_DIR, reports_dir: Path = config.REPORTS_DIR,
                 models_dir: Path = config.MODELS_DIR, verbose: bool = True):
        self.data_path = Path(data_path)
        self.reports_dir = Path(reports_dir)
        self.models_dir = Path(models_dir)
        self.verbose = verbose

    def log(self, msg):
        if self.verbose:
            print(msg)

    # Tahap 1–2
    def load(self):
        self.df, self.report = load_dataset(self.data_path)
        self.log(f"Data bersih: {self.report.n_clean} baris (kembar dibuang: {self.report.dropped_duplicates})")
        for w in self.report.warnings:
            self.log(f"  PERINGATAN: {w}")
        return self

    # Tahap 3
    def split(self, leakage_threshold: float = config.LEAKAGE_THRESHOLD):
        train_idx, test_idx = split_by_source(self.df)
        self.train_idx_all, self.test_idx = train_idx, test_idx
        self.train_idx, self.leaked_idx = remove_leakage(self.df, train_idx, test_idx, leakage_threshold)
        self.train_df = self.df.loc[self.train_idx].reset_index(drop=True)
        self.test_df = self.df.loc[self.test_idx].reset_index(drop=True)
        self.groups = similarity_groups(self.train_df["text_norm"])
        self.log(f"Latih: {len(self.train_df)} | Uji: {len(self.test_df)} | dibuang karena bocor: {len(self.leaked_idx)} "
                 f"| kelompok CV: {len(set(self.groups))}")
        return self

    @property
    def X_train(self):
        return self.train_df["pertanyaan"].tolist()

    @property
    def y_train(self):
        return self.train_df["intent"].to_numpy()

    # Tahap 7
    def tune(self):
        self.tuning, self.params = {}, {}
        for name in config.CANDIDATES:
            self.tuning[name] = tune(name, self.X_train, self.y_train, self.groups)
            self.params[name] = best_params(self.tuning[name])
            self.log(f"{name}: setelan terbaik {self.params[name]} "
                     f"(F1 CV {self.tuning[name].iloc[0]['f1_macro_cv']:.3f})")
        return self

    # Tahap 8
    def thresholds(self):
        self.threshold_info = {n: confidence_threshold(n, self.params[n], self.X_train, self.y_train, self.groups)
                               for n in config.CANDIDATES}
        for n, info in self.threshold_info.items():
            self.log(f"{n}: ambang keyakinan {info['ambang']:.3f}")
        return self

    def evaluate(self):
        baseline = build_model(config.BASELINE).fit(self.X_train, self.y_train)
        self.baseline_result = evaluate(config.BASELINE, baseline, self.test_df)
        self.results, self.targets, self.fitted = {}, {}, {}
        for name in config.CANDIDATES:
            model = build_model(name, **self.params[name]).fit(self.X_train, self.y_train)
            res = evaluate(name, model, self.test_df, self.threshold_info[name]["ambang"], self.params[name])
            res.size_mb = model_size_mb(model)
            res.latency_ms = latency_ms(model, self.test_df["pertanyaan"])
            self.fitted[name], self.results[name] = model, res
            self.targets[name] = check_targets(res, self.baseline_result.f1_macro)
            self.log(f"{name}: F1 macro uji {res.f1_macro:.3f} ({res.coverage})")
        self.log(f"{config.BASELINE}: F1 macro uji {self.baseline_result.f1_macro:.3f}")
        return self

    def select(self):
        self.chosen, self.reasons = select_model(self.results, self.targets)
        self.log(f"Model terpilih: {self.chosen}")
        for r in self.reasons:
            self.log(f"  - {r}")
        return self

    def _score(self, model, test_df=None):
        test_df = self.test_df if test_df is None else test_df
        pred = model.predict(test_df["pertanyaan"].tolist())
        asli = test_df["sumber"] == config.REAL_SOURCE
        return {"f1_macro": macro_f1(test_df["intent"], pred),
                "f1_macro_asli": macro_f1(test_df.loc[asli, "intent"], pred[asli.to_numpy()])}

    def sensitivity(self):
        """Tahap 3.2: skor pada ambang kebocoran 0,9 / 0,8 / 0,7 (setelan hasil tuning)."""
        train_all, test_idx = self.train_idx_all, self.test_idx
        rows = []
        for thr in config.SENSITIVITY_THRESHOLDS:
            kept, leaked = remove_leakage(self.df, train_all, test_idx, thr)
            tr = self.df.loc[kept]
            for name in config.CANDIDATES:
                model = build_model(name, **self.params[name]).fit(tr["pertanyaan"].tolist(), tr["intent"].to_numpy())
                rows.append({"ambang_kebocoran": thr, "model": name, "dibuang": len(leaked), **self._score(model)})
        self.sensitivity_table = pd.DataFrame(rows)
        return self

    def ablation(self):
        """Tahap 4.6 & 6.4: model terpilih dengan/tanpa preprocessing dan class_weight."""
        p = self.params[self.chosen]
        variants = {
            "lengkap (preprocessing + balanced)": {},
            "tanpa preprocessing": {"preprocess": False},
            "tanpa class_weight": {"class_weight": None},
        }
        rows = []
        for label, kw in variants.items():
            model = build_model(self.chosen, **p, **kw).fit(self.X_train, self.y_train)
            per = f1_per_intent(self.test_df["intent"], model.predict(self.test_df["pertanyaan"].tolist()))
            rows.append({"varian": label, **self._score(model),
                         **{f"f1_{k}": per.get(k) for k in ("klarifikasi", config.OUT_OF_CONTEXT, "tanya_kondisi")}})
        self.ablation_table = pd.DataFrame(rows)
        return self

    def tuning_effect(self):
        """Tahap 7.3: setelan awal (v1) vs hasil tuning, dinilai di data uji (hanya dilaporkan)."""
        rows = []
        for name in config.CANDIDATES:
            for label, params in (("sebelum tuning", config.UNTUNED_PARAMS[name]), ("sesudah tuning", self.params[name])):
                model = build_model(name, **params).fit(self.X_train, self.y_train)
                rows.append({"model": name, "setelan": label, **params, **self._score(model)})
        self.tuning_effect_table = pd.DataFrame(rows)
        return self

    # Tahap 9
    def train_final(self):
        """Latih ulang model terpilih dengan seluruh data (Tahap 9.1)."""
        self.final_model = build_model(self.chosen, **self.params[self.chosen]).fit(
            self.df["pertanyaan"].tolist(), self.df["intent"].to_numpy())
        self.log(f"Model final dilatih ulang dengan {len(self.df)} baris.")
        return self

    def metadata(self) -> dict:
        res = self.results[self.chosen]
        comp = composition(self.df)
        return {
            "model": self.chosen,
            "labels": list(config.LABELS),
            "ambang_keyakinan": self.threshold_info[self.chosen]["ambang"],
            "max_length": config.MAX_LENGTH,
            "params": self.params[self.chosen],
            "class_weight": "balanced",
            "trained_on": "seluruh data setelah Tahap 1–2 (sintetis + tulisan manusia); skor di bawah dari tahap evaluasi",
            "dataset": {
                "path": "ds/data" if Path(self.report.path).resolve() == (config.ML_DIR.parent / "ds" / "data").resolve()
                        else Path(self.report.path).name,
                "files": self.report.n_raw,
                "sha256": self.report.sha256,
                "rows_clean": self.report.n_clean,
                "dropped_duplicates": self.report.dropped_duplicates,
                "per_intent_sumber": comp.drop(index="total").drop(columns="total").to_dict(orient="index"),
                "warnings": self.report.warnings,
            },
            "evaluation": {
                "leakage_threshold": config.LEAKAGE_THRESHOLD,
                "leakage_removed": int(len(self.leaked_idx)),
                "n_train": len(self.train_df),
                "n_test": len(self.test_df),
                "f1_macro": res.f1_macro,
                "coverage": res.coverage,
                "accuracy": res.accuracy,
                "per_source": res.per_source,
                "false_reject": res.false_reject,
                "out_of_context": res.out_of_context,
                "baseline_f1_macro": self.baseline_result.f1_macro,
                "candidates": {n: {"f1_macro": r.f1_macro, "params": r.params} for n, r in self.results.items()},
                "selection_reasons": self.reasons,
                "targets": self.targets[self.chosen].to_dict(orient="records"),
            },
        }

    def save(self):
        self.saved = save_model(self.final_model, self.metadata(), self.models_dir)
        self.log(f"Tersimpan sebagai {self.saved['version']}"
                 + (f" (versi lama diarsipkan ke {self.saved['archived_to']})" if self.saved["archived_to"] else ""))
        return self

    def write_reports(self):
        d = self.reports_dir
        d.mkdir(parents=True, exist_ok=True)
        pd.concat(self.tuning.values()).to_csv(d / "tuning.csv", index=False)
        summary = [{"model": config.BASELINE, "f1_macro": self.baseline_result.f1_macro,
                    "akurasi": self.baseline_result.accuracy, "cakupan": self.baseline_result.coverage}]
        for n, r in self.results.items():
            summary.append({"model": n, "features": r.params["features"], "C": r.params["C"], "f1_macro": r.f1_macro,
                            "akurasi": r.accuracy, "cakupan": r.coverage,
                            "f1_macro_asli": r.per_source.get(config.REAL_SOURCE, {}).get("f1_macro"),
                            "ambang": r.threshold, "tolak_keliru": r.false_reject.get("rasio"),
                            "ukuran_mb": r.size_mb, "latensi_ms": r.latency_ms})
        pd.DataFrame(summary).to_csv(d / "perbandingan_model.csv", index=False)
        for n, r in self.results.items():
            self.targets[n].to_csv(d / f"cek_target_{n}.csv", index=False)
            r.confusion.to_csv(d / f"confusion_matrix_{n}.csv")
            r.predictions.to_csv(d / f"prediksi_uji_{n}.csv", index=False)
        self.sensitivity_table.to_csv(d / "sensitivitas_kebocoran.csv", index=False)
        self.ablation_table.to_csv(d / "ablation.csv", index=False)
        self.tuning_effect_table.to_csv(d / "pengaruh_tuning.csv", index=False)
        (d / "pemilihan_model.json").write_text(json.dumps({"terpilih": self.chosen, "alasan": self.reasons},
                                                           ensure_ascii=False, indent=2), encoding="utf-8")
        self.log(f"Laporan ditulis ke {d}")
        return self

    def run_all(self, save: bool = True):
        self.load().split().tune().thresholds().evaluate().select()
        self.sensitivity().ablation().tuning_effect().write_reports()
        if save:
            self.train_final().save()
        return self
