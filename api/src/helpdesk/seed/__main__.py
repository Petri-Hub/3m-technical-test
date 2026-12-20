import logging

from helpdesk.seed.runner import run_seed

if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    run_seed()
