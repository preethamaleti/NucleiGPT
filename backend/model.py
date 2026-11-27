# backend/model.py
import os
import torch
from transformers import AutoTokenizer, AutoModelForCausalLM, BitsAndBytesConfig
from peft import PeftModel

print("Loading tokenizer & model...")

BASE_MODEL_PATH = os.getenv("BASE_MODEL_PATH", "Qwen/Qwen2.5-3B")

bnb_config = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_quant_type="nf4",
    bnb_4bit_compute_dtype=torch.float16,
    bnb_4bit_use_double_quant=True
)

tokenizer = AutoTokenizer.from_pretrained(
    BASE_MODEL_PATH,
    trust_remote_code=True
)

if tokenizer.pad_token is None:
    tokenizer.pad_token = tokenizer.eos_token

print("✅ Tokenizer loaded")

base_model = AutoModelForCausalLM.from_pretrained(
    BASE_MODEL_PATH,
    quantization_config=bnb_config,
    device_map=None,          # 🚨 DO NOT CHANGE
    low_cpu_mem_usage=True,
    trust_remote_code=True
)

base_model.config.use_cache = False
base_model.eval()

print("✅ Base model loaded (4-bit)")

# ---- Attach adapters (NO MERGE) ----
model = PeftModel.from_pretrained(
    base_model,
    "kovidritesh/qwen2.5_cpt_inter",
    is_trainable=False
)
print("✅ CPT adapter loaded")

# model = PeftModel.from_pretrained(
#     model,
#     "kovidritesh/Qwen2.5_IFT_F",
#     is_trainable=False
# )
# print("✅ IFT adapter loaded")

model = PeftModel.from_pretrained(
    model,
    "kovidritesh/Qwen2.5_GRPO_RL",
    is_trainable=False
)
print("✅ GRPO adapter loaded")

model.eval()

print("🔥 Model fully ready")

