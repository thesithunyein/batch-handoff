#![no_std]

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short, token::TokenClient, Address,
    Env, Symbol, Vec,
};

#[cfg(test)]
mod test;

#[contract]
pub struct BatchPayout;

#[contracttype]
#[derive(Clone)]
struct Config {
    owner: Address,
    operator: Address,
    usdc: Address,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Status {
    Pending,
    Executed,
    Cancelled,
    Expired,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Batch {
    pub recipients: Vec<(Address, i128)>,
    pub total: i128,
    pub status: Status,
    pub expires_at: u64,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    AlreadyExecuted = 1,
    Cancelled = 2,
    Expired = 3,
    Unauthorized = 4,
    DuplicateBatchId = 5,
    NotFound = 6,
    TooManyRecipients = 7,
    InvalidAmount = 8,
    InvalidRecipient = 9,
}

const CONFIG: Symbol = symbol_short!("config");
const TTL: u32 = 1_000_000;

fn config(env: &Env) -> Config {
    env.storage().instance().extend_ttl(TTL / 2, TTL);
    env.storage().instance().get(&CONFIG).unwrap()
}

fn store(env: &Env, id: u64, batch: &Batch) {
    let storage = env.storage().persistent();
    storage.set(&id, batch);
    storage.extend_ttl(&id, TTL / 2, TTL);
}

fn load(env: &Env, id: u64) -> Result<Batch, Error> {
    let storage = env.storage().persistent();
    let mut batch: Batch = storage.get(&id).ok_or(Error::NotFound)?;
    storage.extend_ttl(&id, TTL / 2, TTL);
    if batch.status == Status::Pending && env.ledger().timestamp() >= batch.expires_at {
        batch.status = Status::Expired;
    }
    Ok(batch)
}

#[contractimpl]
impl BatchPayout {
    // Bind the roles at deployment so there is no uninitialized takeover window.
    pub fn __constructor(env: Env, owner: Address, operator: Address, usdc: Address) {
        Self::init(env, owner, operator, usdc).unwrap();
    }

    pub fn init(env: Env, owner: Address, operator: Address, usdc: Address) -> Result<(), Error> {
        if env.storage().instance().has(&CONFIG) || owner == operator {
            return Err(Error::Unauthorized);
        }
        env.storage().instance().set(
            &CONFIG,
            &Config {
                owner,
                operator,
                usdc,
            },
        );
        env.storage().instance().extend_ttl(TTL / 2, TTL);
        Ok(())
    }

    // OZ CallContract scopes by address. Each method must enforce its own role.
    pub fn approve_and_fund(
        env: Env,
        batch_id: u64,
        recipients: Vec<(Address, i128)>,
        expires_at: u64,
    ) -> Result<(), Error> {
        let cfg = config(&env);
        cfg.owner.require_auth();
        if env.storage().persistent().has(&batch_id) {
            return Err(Error::DuplicateBatchId);
        }
        if expires_at <= env.ledger().timestamp() {
            return Err(Error::Expired);
        }
        if recipients.len() > 5 {
            return Err(Error::TooManyRecipients);
        }
        if recipients.is_empty() {
            return Err(Error::InvalidAmount);
        }
        let escrow = env.current_contract_address();
        let mut total = 0i128;
        for (address, amount) in recipients.iter() {
            if amount <= 0 {
                return Err(Error::InvalidAmount);
            }
            if address == escrow {
                return Err(Error::InvalidRecipient);
            }
            total = total.checked_add(amount).ok_or(Error::InvalidAmount)?;
        }
        TokenClient::new(&env, &cfg.usdc).transfer(&cfg.owner, &escrow, &total);
        store(
            &env,
            batch_id,
            &Batch {
                recipients,
                total,
                status: Status::Pending,
                expires_at,
            },
        );
        Ok(())
    }

    pub fn execute(env: Env, batch_id: u64) -> Result<(), Error> {
        let cfg = config(&env);
        cfg.operator.require_auth();
        let mut batch = load(&env, batch_id)?;
        match batch.status {
            Status::Executed => return Err(Error::AlreadyExecuted),
            Status::Cancelled => return Err(Error::Cancelled),
            Status::Expired => return Err(Error::Expired),
            Status::Pending => (),
        }
        let token = TokenClient::new(&env, &cfg.usdc);
        for (recipient, amount) in batch.recipients.iter() {
            token.transfer(&env.current_contract_address(), &recipient, &amount);
        }
        batch.status = Status::Executed;
        store(&env, batch_id, &batch);
        Ok(())
    }

    pub fn cancel(env: Env, batch_id: u64) -> Result<(), Error> {
        let cfg = config(&env);
        cfg.owner.require_auth();
        let mut batch = load(&env, batch_id)?;
        match batch.status {
            Status::Executed => return Err(Error::AlreadyExecuted),
            Status::Cancelled => return Err(Error::Cancelled),
            // Expiry disables execution while preserving the owner's refund.
            Status::Pending | Status::Expired => (),
        }
        TokenClient::new(&env, &cfg.usdc).transfer(
            &env.current_contract_address(),
            &cfg.owner,
            &batch.total,
        );
        batch.status = Status::Cancelled;
        store(&env, batch_id, &batch);
        Ok(())
    }

    pub fn get_batch(env: Env, batch_id: u64) -> Result<Batch, Error> {
        load(&env, batch_id)
    }
}
