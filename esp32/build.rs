fn main() {
    // Os blocos compilados em tempo de execução entram nesta tabela.
    println!("cargo:rustc-link-arg=--export-table");
    println!("cargo:rustc-link-arg=--growable-table");
}
