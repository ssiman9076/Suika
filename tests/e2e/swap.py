# 새 버전으로 바뀌는 순간. 내용은 swap.mjs에 있다
import os,subprocess,sys
sys.exit(subprocess.call(['node',os.path.join(os.path.dirname(os.path.abspath(__file__)),'swap.mjs')]))
