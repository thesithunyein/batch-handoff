#![no_std]

use soroban_sdk::{contract, contractimpl, symbol_short, Address, Env, Symbol};

#[contract]
pub struct Probe;

const ACCOUNT: Symbol = symbol_short!("account");

fn ping(env: &Env) -> Address {
    let account: Address = env.storage().instance().get(&ACCOUNT).unwrap();
    account.require_auth();
    account
}

#[contractimpl]
impl Probe {
    pub fn __constructor(env: Env, account: Address) {
        env.storage().instance().set(&ACCOUNT, &account);
    }

    pub fn allowed_ping(env: Env) -> Address {
        ping(&env)
    }

    pub fn other_ping(env: Env) -> Address {
        ping(&env)
    }
}
