use super::*;
use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    testutils::{Address as _, Ledger},
    token::StellarAssetClient,
    vec, IntoVal, MuxedAddress,
};

// Actual contract invokers exercise host authorization without disabling checks.
#[contract]
struct Actor;

#[contractimpl]
impl Actor {
    pub fn issue(env: Env, token: Address, to: Address) {
        StellarAssetClient::new(&env, &token).mint(&to, &100);
    }

    pub fn fund(env: Env, batch: Address, token: Address, rows: Vec<(Address, i128)>) -> u32 {
        let total = rows.iter().fold(0i128, |a, (_, b)| a.saturating_add(b));
        let args = (
            env.current_contract_address(),
            MuxedAddress::from(&batch),
            total,
        );
        env.authorize_as_current_contract(vec![
            &env,
            InvokerContractAuthEntry::Contract(SubContractInvocation {
                context: ContractContext {
                    contract: token,
                    fn_name: symbol_short!("transfer"),
                    args: args.into_val(&env),
                },
                sub_invocations: vec![&env],
            }),
        ]);
        match BatchPayoutClient::new(&env, &batch).try_approve_and_fund(&1, &rows, &1000) {
            Ok(Ok(())) => 0,
            Err(Ok(error)) => error as u32,
            _ => panic!("funding failed"),
        }
    }

    pub fn run(env: Env, batch: Address) -> u32 {
        match BatchPayoutClient::new(&env, &batch).try_execute(&1) {
            Ok(Ok(())) => 0,
            Err(Ok(error)) => error as u32,
            _ => panic!("execution failed"),
        }
    }

    pub fn refund(env: Env, batch: Address) {
        BatchPayoutClient::new(&env, &batch).cancel(&1);
    }
}

struct Case {
    env: Env,
    owner: Address,
    operator: Address,
    token: Address,
    batch: Address,
    rows: Vec<(Address, i128)>,
}

impl Case {
    fn new() -> Self {
        let env = Env::default();
        let owner = env.register(Actor, ());
        let operator = env.register(Actor, ());
        let token = env
            .register_stellar_asset_contract_v2(owner.clone())
            .address();
        let batch = env.register(BatchPayout, (&owner, &operator, &token));
        ActorClient::new(&env, &owner).issue(&token, &owner);
        let rows = vec![
            &env,
            (Address::generate(&env), 2),
            (Address::generate(&env), 3),
            (Address::generate(&env), 4),
        ];
        Self {
            env,
            owner,
            operator,
            token,
            batch,
            rows,
        }
    }

    fn fund(&self) -> u32 {
        ActorClient::new(&self.env, &self.owner).fund(&self.batch, &self.token, &self.rows)
    }

    fn run(&self) -> u32 {
        ActorClient::new(&self.env, &self.operator).run(&self.batch)
    }

    fn balance(&self, address: &Address) -> i128 {
        TokenClient::new(&self.env, &self.token).balance(address)
    }

    fn client(&self) -> BatchPayoutClient<'_> {
        BatchPayoutClient::new(&self.env, &self.batch)
    }
}

#[test]
fn payout_once() {
    let c = Case::new();
    assert_eq!(c.fund(), 0);
    assert_eq!(c.balance(&c.owner), 91);
    assert_eq!(c.balance(&c.batch), 9);
    assert_eq!(c.client().get_batch(&1).status, Status::Pending);
    assert_eq!(c.run(), 0);
    assert_eq!(c.run(), Error::AlreadyExecuted as u32);
    assert_eq!(c.fund(), Error::DuplicateBatchId as u32);
    assert_eq!(c.client().get_batch(&1).status, Status::Executed);
    assert_eq!(c.balance(&c.batch), 0);
    for (addr, amount) in c.rows.iter() {
        assert_eq!(c.balance(&addr), amount);
    }
}

#[test]
fn cancelled() {
    let c = Case::new();
    assert_eq!(c.fund(), 0);
    ActorClient::new(&c.env, &c.owner).refund(&c.batch);
    assert_eq!(c.balance(&c.owner), 100);
    assert_eq!(c.run(), Error::Cancelled as u32);
    assert_eq!(c.fund(), Error::DuplicateBatchId as u32);
}

#[test]
fn expired() {
    let c = Case::new();
    assert_eq!(c.fund(), 0);
    c.env.ledger().set_timestamp(1000);
    assert_eq!(c.run(), Error::Expired as u32);
    assert_eq!(c.client().get_batch(&1).status, Status::Expired);
    ActorClient::new(&c.env, &c.owner).refund(&c.batch);
    assert_eq!(c.balance(&c.owner), 100);
}

#[test]
fn unauthorized() {
    let c = Case::new();
    assert_eq!(
        c.client().try_init(&c.operator, &c.owner, &c.token),
        Err(Ok(Error::Unauthorized))
    );
    assert_eq!(c.fund(), 0);
    assert!(c.client().try_execute(&1).is_err());
    assert!(c.client().try_cancel(&1).is_err());
    assert!(c.client().try_approve_and_fund(&2, &c.rows, &1000).is_err());
    assert_eq!(c.balance(&c.batch), 9);
}

#[test]
fn not_found() {
    let c = Case::new();
    assert_eq!(c.run(), Error::NotFound as u32);
}

#[test]
fn wrong_roles_leave_funding_pending() {
    let c = Case::new();
    assert_eq!(c.fund(), 0);
    let stranger = c.env.register(Actor, ());
    assert!(ActorClient::new(&c.env, &c.operator)
        .try_refund(&c.batch)
        .is_err());
    assert!(ActorClient::new(&c.env, &stranger)
        .try_run(&c.batch)
        .is_err());
    assert_eq!(c.client().get_batch(&1).status, Status::Pending);
    assert_eq!(c.balance(&c.batch), 9);
    assert_eq!(c.run(), 0);
}

#[test]
fn missing_last_trustline_rolls_back_transfers() {
    let mut c = Case::new();
    // A classic G account without a trustline, unlike generated contract addresses.
    let last = Address::from_str(
        &c.env,
        "GDWWKJDR75SDAPTVNQ4JY6JFQKIYPVHCEQSE3376X3W3JTHCNBUFUMU7",
    );
    c.rows.set(2, (last.clone(), 4));
    let token = TokenClient::new(&c.env, &c.token);
    let missing = Err(Ok(soroban_sdk::Error::from_contract_error(13)));
    assert_eq!(token.try_balance(&last), missing);
    assert_eq!(c.fund(), 0);
    assert!(ActorClient::new(&c.env, &c.operator)
        .try_run(&c.batch)
        .is_err());
    assert_eq!(c.client().get_batch(&1).status, Status::Pending);
    assert_eq!(c.balance(&c.batch), 9);
    assert_eq!(token.try_balance(&last), missing);
    for (recipient, _) in c.rows.iter().take(2) {
        assert_eq!(c.balance(&recipient), 0);
    }
    ActorClient::new(&c.env, &c.owner).refund(&c.batch);
    assert_eq!(c.balance(&c.owner), 100);
}

#[test]
fn invalid_rows() {
    let mut c = Case::new();
    for value in [0, -1, i128::MAX] {
        c.rows.set(0, (c.owner.clone(), value));
        assert_eq!(c.fund(), Error::InvalidAmount as u32);
    }
    c.rows.set(0, (c.batch.clone(), 1));
    assert_eq!(c.fund(), Error::InvalidRecipient as u32);
    c.rows.append(&c.rows.clone());
    assert_eq!(c.fund(), Error::TooManyRecipients as u32);
    assert_eq!(c.balance(&c.owner), 100);
}
