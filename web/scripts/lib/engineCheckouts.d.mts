/** The engine-java checkout: ENGINE_JAVA, else `<simulator>/../engine-java`, else null (see engineCheckouts.mjs). */
export declare function engineJavaDir(): string | null;
/** The engine-astra checkout: ENGINE_ASTRA, else `<simulator>/../engine-astra`, else null. */
export declare function engineAstraDir(): string | null;
/** The engine-java checkout, or exits with a message naming ENGINE_JAVA. */
export declare function requireEngineJava(): string;
/** The engine-astra checkout, or exits with a message naming ENGINE_ASTRA. */
export declare function requireEngineAstra(): string;
